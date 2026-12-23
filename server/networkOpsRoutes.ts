import crypto from 'crypto';
import express from 'express';
import { z } from 'zod';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../src/data/maharashtraAreas';
import {
  buildInitialDemoNetworkState,
  loadPersistentNetworkOpsState,
  savePersistentNetworkOpsState,
  type NetworkOpsState,
} from '../src/lib/networkOpsStore';
import {
  analyzeRepairRequestAndMatch,
  matchLogisticsCapacity,
  matchManufacturingCapabilities,
  matchSurplusItems,
} from '../src/lib/networkMatchingEngine';
import { buildTrustMeshFromResource } from '../src/lib/trustMeshEngine';
import { runUnifiedNetworkSearch } from '../src/lib/unifiedSearchEngine';
import type {
  CompanyResourceProfile,
  IndiqModuleId,
  LogisticsFleetListing,
  RepairServiceRequest,
  ServiceQuoteRecord,
  ServiceRfqRecord,
  SurplusExchangeItem,
} from '../src/types/network';
import { extractModuleCandidateFeatures } from '../src/lib/mlFeatures';
import { mlEventStore, pseudonymizeActorId } from './mlEventStore';
import {
  probeFastApiMlHealth,
  rankWithOptionalMlGateway,
  type MlGatewayCandidateInput,
} from './mlGateway';

export interface NetworkOpsAuthDeps {
  requireVerifiedUserOrDemo: express.RequestHandler;
  resolveOptionalAuth: (req: express.Request) => Promise<{
    uid: string | null;
    email: string | null;
    isAdmin: boolean;
    isDemoSession: boolean;
  }>;
}

const ProcessEnum = z.enum([
  'cnc_turning',
  'cnc_milling_vmc',
  'laser_cutting',
  'plasma_cutting',
  'mig_tig_welding',
  'sheet_metal_bending',
  'heavy_fabrication',
  'injection_moulding',
  'powder_coating',
  'heat_treatment',
  'surface_grinding',
  'cylindrical_grinding',
  'sand_investment_casting',
]);

const MaterialEnum = z.enum([
  'mild_steel_is2062',
  'ss304',
  'ss316',
  'en19_en24_alloy',
  'aluminium_6061_7075',
  'cast_iron_fg260',
  'high_chrome_cr27',
  'brass_bronze_pb2',
  'ptfe_nylon_uhmw',
  'epdm_viton_elastomer',
]);

const RepairCategoryEnum = z.enum([
  'cnc_spindle_drive',
  'hydraulic_press_valve',
  'motor_rewinding_balancing',
  'gearbox_overhaul',
  'pump_seal_reconditioning',
  'plc_vfd_automation',
  'ash_valve_rebuilding',
]);

const VehicleTypeEnum = z.enum([
  'pickup_1_2t',
  'lcv_3_5t_closed',
  'eicher_7t_open',
  'truck_10t_flatbed',
  'container_16t_20ft',
  'trailer_25t_hydraulic',
]);

const CreateResourceSchema = z.object({
  companyName: z.string().min(2).max(140),
  district: z.string().min(2).max(80),
  industrialArea: z.string().min(2).max(120),
  certifications: z.array(z.string().max(80)).max(12).default([]),
  supportsCapacityX: z.boolean().default(true),
  supportsJobBridge: z.boolean().default(true),
  processes: z.array(ProcessEnum).min(1).max(13),
  materials: z.array(MaterialEnum).min(1).max(10),
  machineName: z.string().min(2).max(120).optional(),
  maxLengthMm: z.number().min(10).max(30000).default(1000),
  maxWidthMm: z.number().min(10).max(10000).default(600),
  maxHeightMm: z.number().min(5).max(10000).default(600),
  tightestToleranceMm: z.number().min(0.001).max(5).default(0.05),
  minBatchQty: z.number().int().min(1).max(100000).default(1),
  maxBatchQty: z.number().int().min(1).max(1000000).default(1000),
  weeklyAvailableMachineHours: z.number().min(0).max(1000).nullable().optional(),
  typicalLeadTimeDays: z.number().int().min(1).max(180).nullable().optional(),
  supportsServiceGraph: z.boolean().default(false),
  repairCategories: z.array(RepairCategoryEnum).max(7).default([]),
  responseSlaHours: z.number().min(1).max(168).nullable().optional(),
  onSiteFieldVisit: z.boolean().default(false),
});

const CreateSurplusSchema = z.object({
  sellerName: z.string().min(2).max(140),
  district: z.string().min(2).max(80),
  industrialArea: z.string().min(2).max(120),
  itemKind: z.enum(['unused_spare', 'excess_raw_material', 'dead_stock_batch', 'factory_accessory']),
  title: z.string().min(3).max(160),
  partNumberOrGrade: z.string().min(1).max(100),
  materialOrSpec: z.string().min(2).max(160),
  dimensionsSummary: z.string().max(160).default('Standard OEM dimensions'),
  condition: z.enum(['unused_sealed', 'unused_open_box', 'oem_overstock', 'reusable_surplus']),
  quantityAvailable: z.number().positive().max(1000000),
  unit: z.string().min(1).max(24).default('pcs'),
  askingPriceInr: z.number().positive().max(100000000),
  originalReferencePriceInr: z.number().positive().max(100000000).nullable().optional(),
  negotiable: z.boolean().default(true),
  pickupTerms: z.string().min(2).max(240).default('Ex-Works MIDC gate pass pickup'),
});

const CreateRepairRequestSchema = z.object({
  requesterName: z.string().min(2).max(100).optional(),
  requesterOrg: z.string().min(2).max(140),
  district: z.string().min(2).max(80),
  industrialArea: z.string().min(2).max(120),
  machineManufacturer: z.string().min(1).max(100),
  machineModel: z.string().min(1).max(100),
  symptomNotes: z.string().min(5).max(1200),
  explicitCategory: RepairCategoryEnum.optional(),
  urgency: z.enum(['standard', 'urgent_24h', 'breakdown_critical']).default('urgent_24h'),
  targetProviderIds: z.array(z.string().max(80)).max(15).default([]),
});

const CreateLogisticsSchema = z.object({
  providerName: z.string().min(2).max(140),
  baseDistrict: z.string().min(2).max(80),
  baseIndustrialArea: z.string().min(2).max(120),
  originCorridor: z.string().min(2).max(120),
  destinationCorridor: z.string().min(2).max(120),
  vehicleType: VehicleTypeEnum,
  maxPayloadKg: z.number().min(100).max(60000),
  cargoBedLengthMm: z.number().min(500).max(20000).default(4200),
  cargoBedWidthMm: z.number().min(500).max(4000).default(1850),
  cargoBedHeightMm: z.number().min(500).max(4000).default(1850),
  isReturnLoadAvailable: z.boolean().default(true),
  spareCapacityPercent: z.number().min(5).max(100).nullable().optional(),
  availableFromDate: z.string().min(4).max(32),
  rateBasisNote: z.string().max(240).default('Quote on confirmed weight & dock unloading'),
});

const CreateServiceRfqSchema = z.object({
  module: z.enum(['part', 'manufacturing', 'surplus', 'job_work', 'repair', 'logistics']),
  buyerOrg: z.string().min(2).max(140),
  title: z.string().min(3).max(180),
  summarySpecs: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  targetDistrict: z.string().min(2).max(80),
  targetIndustrialArea: z.string().min(2).max(120),
  quantity: z.number().positive().max(1000000).default(1),
  unit: z.string().min(1).max(24).default('nos'),
  urgency: z.enum(['standard', 'urgent_24h', 'breakdown_critical']).default('standard'),
  targetProviderIds: z.array(z.string().max(80)).max(20).default([]),
  notes: z.string().max(1200).default(''),
});

const CreateServiceQuoteSchema = z.object({
  providerId: z.string().min(2).max(80),
  providerName: z.string().min(2).max(140),
  quotedPriceInr: z.number().positive().max(100000000),
  leadTimeDescription: z.string().min(2).max(100),
  technicalNotes: z.string().max(800).default(''),
});

function resolveClusterCoords(district: string, areaName: string): { lat: number; lng: number } {
  const exact = MAHARASHTRA_INDUSTRIAL_AREAS.find(
    (a) =>
      a.district.toLowerCase() === district.toLowerCase() &&
      a.name.toLowerCase().includes(areaName.toLowerCase().split(' ')[0])
  );
  if (exact) return { lat: exact.lat, lng: exact.lng };
  const byDistrict = MAHARASHTRA_INDUSTRIAL_AREAS.find(
    (a) => a.district.toLowerCase() === district.toLowerCase()
  );
  if (byDistrict) return { lat: byDistrict.lat, lng: byDistrict.lng };
  return { lat: 18.6279, lng: 73.8442 };
}

function reorderByIds<T>(
  items: T[],
  orderedIds: string[],
  getId: (item: T) => string
): T[] {
  const rankMap = new Map<string, number>();
  orderedIds.forEach((id, idx) => rankMap.set(id, idx));
  return [...items].sort((a, b) => {
    const ra = rankMap.get(getId(a)) ?? Number.MAX_SAFE_INTEGER;
    const rb = rankMap.get(getId(b)) ?? Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}

export function createNetworkOpsRouter(deps: NetworkOpsAuthDeps): {
  router: express.Router;
  resetDemoNetworkState: () => void;
  getLiveStateSnapshot: () => NetworkOpsState;
  getDemoStateSnapshot: () => NetworkOpsState;
} {
  const router = express.Router();
  const persistentState: NetworkOpsState = loadPersistentNetworkOpsState();
  let demoState: NetworkOpsState = buildInitialDemoNetworkState();

  const getStore = (isDemo: boolean): NetworkOpsState => (isDemo ? demoState : persistentState);
  const persistIfLive = (isDemo: boolean) => {
    if (!isDemo) savePersistentNetworkOpsState(persistentState);
  };

  const getCombinedPool = (isDemo: boolean) => {
    if (isDemo) return demoState;
    // Public / live views include persistent real records plus explicitly tagged demo sandbox reference records
    // only when explicitly requested via ?includeDemo=true, keeping live vs demo cleanly separated.
    return persistentState;
  };

  router.get('/overview', async (req, res) => {
    const caller = await deps.resolveOptionalAuth(req);
    const includeDemo = caller.isDemoSession || String(req.query.includeDemo || '') === 'true';
    const live = persistentState;
    const resources = includeDemo ? [...live.resources, ...demoState.resources] : live.resources;
    const surplusItems = includeDemo ? [...live.surplusItems, ...demoState.surplusItems] : live.surplusItems;
    const logisticsListings = includeDemo
      ? [...live.logisticsListings, ...demoState.logisticsListings]
      : live.logisticsListings;

    const mlHealth = await probeFastApiMlHealth();
    const mlServiceStatus = !mlHealth.configured
      ? 'deterministic_typescript_fallback'
      : mlHealth.reachable && mlHealth.weightsLoaded
        ? 'fastapi_ml_ready'
        : mlHealth.reachable
          ? mlHealth.honestStatus
          : 'fastapi_unreachable_fallback';

    res.json({
      demoSandbox: caller.isDemoSession,
      mlServiceConfigured: mlHealth.configured,
      mlWeightsLoaded: mlHealth.weightsLoaded,
      mlServiceStatus,
      counts: {
        resources: resources.length,
        realResources: live.resources.length,
        surplusItems: surplusItems.length,
        logisticsListings: logisticsListings.length,
        repairRequests: getStore(caller.isDemoSession).repairRequests.length,
        serviceRfqs: getStore(caller.isDemoSession).serviceRfqs.length,
      },
      resources,
      surplusItems,
      logisticsListings,
      repairRequests: getStore(caller.isDemoSession).repairRequests,
      serviceRfqs: getStore(caller.isDemoSession).serviceRfqs,
      serviceQuotes: getStore(caller.isDemoSession).serviceQuotes,
    });
  });

  router.post('/search', async (req, res) => {
    const caller = await deps.resolveOptionalAuth(req);
    const query = String(req.body?.query || '').trim();
    if (!query || query.length > 500) {
      res.status(400).json({ error: 'Search query must be between 1 and 500 characters.' });
      return;
    }

    const resources = [...persistentState.resources, ...demoState.resources];
    const surplusItems = [...persistentState.surplusItems, ...demoState.surplusItems];
    const logisticsListings = [...persistentState.logisticsListings, ...demoState.logisticsListings];

    const result = runUnifiedNetworkSearch(query, {
      resources,
      surplusItems,
      logisticsListings,
    });

    const primaryMod: IndiqModuleId = result.detection.primaryModule;
    let gatewayCandidates: MlGatewayCandidateInput[] = [];

    if (primaryMod === 'capacityx' || primaryMod === 'jobbridge') {
      gatewayCandidates = result.capacityMatches.slice(0, 30).map((m) => ({
        candidateId: m.provider.id,
        eligible: m.eligible,
        deterministicScore: m.score,
        textSummary: `${m.provider.companyName} ${m.matchedProcesses.join(' ')} ${m.matchedMaterials.join(' ')} ${m.provider.district}`,
        features: extractModuleCandidateFeatures(primaryMod, {
          candidateId: m.provider.id,
          eligible: m.eligible,
          deterministicScore: m.score,
          distanceKm: m.distanceKm,
          verifiedIdentity: true,
          gstVerified: m.provider.gstVerified,
          certificationsCount: m.provider.certifications.length,
          weeklyAvailableHours: m.provider.weeklyAvailableMachineHours,
          toleranceMarginMm: m.provider.tightestToleranceMm,
          leadTimeDays: m.provider.typicalLeadTimeDays,
          isNewSupplier: true,
        }),
      }));
    } else if (primaryMod === 'surplusx') {
      gatewayCandidates = result.surplusMatches.slice(0, 30).map((item, idx) => ({
        candidateId: item.id,
        eligible: item.status === 'available',
        deterministicScore: Math.max(50, 95 - idx * 5),
        textSummary: `${item.title} ${item.partNumberOrGrade} ${item.materialOrSpec} ${item.district}`,
        features: extractModuleCandidateFeatures('surplusx', {
          candidateId: item.id,
          eligible: item.status === 'available',
          deterministicScore: Math.max(50, 95 - idx * 5),
          priceRatio: item.originalReferencePriceInr
            ? item.askingPriceInr / item.originalReferencePriceInr
            : 1,
          verifiedIdentity: true,
          isNewSupplier: true,
        }),
      }));
    } else if (primaryMod === 'loadmesh') {
      gatewayCandidates = result.logisticsMatches.slice(0, 30).map((m) => ({
        candidateId: m.listing.id,
        eligible: m.eligible,
        deterministicScore: m.score,
        distanceKm: m.estimatedRouteDistanceKm,
        textSummary: `${m.listing.providerName} ${m.listing.originCorridor} ${m.listing.destinationCorridor}`,
        features: extractModuleCandidateFeatures('loadmesh', {
          candidateId: m.listing.id,
          eligible: m.eligible,
          deterministicScore: m.score,
          distanceKm: m.estimatedRouteDistanceKm,
          isReturnLoad: m.listing.isReturnLoadAvailable,
          payloadUtilizationRatio: m.listing.spareCapacityPercent
            ? m.listing.spareCapacityPercent / 100
            : 0.5,
          isNewSupplier: true,
        }),
      }));
    } else if (primaryMod === 'servicegraph' && result.repairAdvice) {
      gatewayCandidates = result.repairAdvice.matchedProviders.slice(0, 25).map((m) => ({
        candidateId: m.provider.id,
        eligible: true,
        deterministicScore: m.score,
        textSummary: `${m.provider.companyName} ${m.provider.repairCategories.join(' ')} ${m.provider.district}`,
        features: extractModuleCandidateFeatures('servicegraph', {
          candidateId: m.provider.id,
          eligible: true,
          deterministicScore: m.score,
          distanceKm: m.distanceKm,
          gstVerified: m.provider.gstVerified,
          certificationsCount: m.provider.certifications.length,
          leadTimeDays: m.provider.responseSlaHours ? m.provider.responseSlaHours / 24 : 1,
          isNewSupplier: true,
        }),
      }));
    }

    const mlRank = await rankWithOptionalMlGateway({
      module: primaryMod,
      query,
      candidates: gatewayCandidates,
    });

    // CRITICAL: Only mark `fastapi_ml` when FastAPI returned verified, loaded model weights
    result.mlBackendUsed = mlRank.backendUsed;
    if (mlRank.backendUsed === 'fastapi_ml' && mlRank.orderedCandidateIds.length > 0) {
      if (primaryMod === 'capacityx' || primaryMod === 'jobbridge') {
        result.capacityMatches = reorderByIds(
          result.capacityMatches,
          mlRank.orderedCandidateIds,
          (m) => m.provider.id
        );
      } else if (primaryMod === 'surplusx') {
        result.surplusMatches = reorderByIds(
          result.surplusMatches,
          mlRank.orderedCandidateIds,
          (item) => item.id
        );
      } else if (primaryMod === 'loadmesh') {
        result.logisticsMatches = reorderByIds(
          result.logisticsMatches,
          mlRank.orderedCandidateIds,
          (m) => m.listing.id
        );
      } else if (primaryMod === 'servicegraph' && result.repairAdvice) {
        result.repairAdvice.matchedProviders = reorderByIds(
          result.repairAdvice.matchedProviders,
          mlRank.orderedCandidateIds,
          (m) => m.provider.id
        );
      }
    }

    const searchId = `srch-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const topCandidate = gatewayCandidates[0];
    mlEventStore.recordEvent({
      eventCategory: 'search',
      eventType: 'unified_search',
      module: primaryMod,
      actorPseudoId: pseudonymizeActorId(caller.uid),
      groupId: searchId,
      searchId,
      querySanitized: query,
      district: result.detection.detectedLocation?.district ?? null,
      candidateIds: gatewayCandidates.slice(0, 10).map((c) => c.candidateId),
      candidateRankings: gatewayCandidates.slice(0, 10).map((c, idx) => ({
        candidateId: c.candidateId,
        rank: idx + 1,
        eligible: c.eligible,
        deterministicScore: c.deterministicScore,
        mlScore: mlRank.mlScoresByCandidate[c.candidateId] ?? null,
      })),
      features: topCandidate?.features,
      outcomeStatus: 'pending_outcome',
      backendUsed: mlRank.backendUsed,
      fallbackReason: mlRank.fallbackReason,
      latencyMs: mlRank.latencyMs,
      isDemo: caller.isDemoSession,
    });

    const store = getStore(caller.isDemoSession);
    store.mlEvents = [
      {
        id: `mle-${Date.now()}-${crypto.randomInt(100, 999)}`,
        eventType: 'unified_search' as const,
        module: primaryMod,
        queryPreview: query.slice(0, 120),
        district: result.detection.detectedLocation?.district,
        resultCount:
          result.partdnaCount +
          result.capacityMatches.filter((m) => m.eligible).length +
          result.surplusMatches.length +
          result.logisticsMatches.filter((m) => m.eligible).length,
        mlBackendUsed: result.mlBackendUsed,
        createdAt: new Date().toISOString(),
        isDemo: caller.isDemoSession,
      },
      ...store.mlEvents,
    ].slice(0, 250);
    persistIfLive(caller.isDemoSession);

    res.json({
      ...result,
      mlMetadata: {
        backendUsed: mlRank.backendUsed,
        modelVersion: mlRank.modelVersion,
        fallbackReason: mlRank.fallbackReason,
        latencyMs: mlRank.latencyMs,
        explanationsByCandidate: mlRank.explanationsByCandidate,
      },
    });
  });

  router.post('/capabilities', deps.requireVerifiedUserOrDemo, (req, res) => {
    const parsed = CreateResourceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid capability listing.', details: parsed.error.flatten() });
      return;
    }
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string };
    const d = parsed.data;
    const coords = resolveClusterCoords(d.district, d.industrialArea);
    const now = new Date().toISOString();

    const record: CompanyResourceProfile = {
      id: `res-${isDemo ? 'demo-' : ''}${Date.now()}-${crypto.randomInt(100, 999)}`,
      ownerUid: authUser.uid,
      companyName: d.companyName.trim(),
      district: d.district,
      industrialArea: d.industrialArea,
      lat: coords.lat,
      lng: coords.lng,
      gstVerified: false,
      certifications: d.certifications,
      supportsCapacityX: d.supportsCapacityX,
      supportsJobBridge: d.supportsJobBridge,
      processes: d.processes,
      materials: d.materials,
      machines: [
        {
          id: `mc-${Date.now()}`,
          machineName: d.machineName?.trim() || `${d.processes[0].replace(/_/g, ' ')} Center`,
          processId: d.processes[0],
          maxLengthMm: d.maxLengthMm,
          maxWidthMm: d.maxWidthMm,
          maxHeightMm: d.maxHeightMm,
          minToleranceMm: d.tightestToleranceMm,
          supportedMaterials: d.materials,
        },
      ],
      tightestToleranceMm: d.tightestToleranceMm,
      maxEnvelopeMm: { length: d.maxLengthMm, width: d.maxWidthMm, height: d.maxHeightMm },
      minBatchQty: d.minBatchQty,
      maxBatchQty: d.maxBatchQty,
      weeklyAvailableMachineHours: d.weeklyAvailableMachineHours ?? null,
      typicalLeadTimeDays: d.typicalLeadTimeDays ?? null,
      supportsServiceGraph: d.supportsServiceGraph,
      repairCategories: d.repairCategories,
      responseSlaHours: d.responseSlaHours ?? null,
      onSiteFieldVisit: d.onSiteFieldVisit,
      provenance: isDemo ? 'synthetic_demo' : 'supplier_submitted',
      sourceName: isDemo ? 'Demo Sandbox Facility Submission' : 'INDIQ Verified Account Capability Submission',
      lastUpdatedAt: now,
      isDemo,
    };

    const store = getStore(isDemo);
    store.resources = [record, ...store.resources].slice(0, 200);
    persistIfLive(isDemo);
    res.status(201).json({ resource: record, demoSandbox: isDemo });
  });

  router.post('/capabilities/match', async (req, res) => {
    const caller = await deps.resolveOptionalAuth(req);
    const pool = [...persistentState.resources, ...demoState.resources];
    const rawMatches = matchManufacturingCapabilities(pool, req.body || {});
    const moduleMode = req.body?.moduleMode === 'jobbridge' ? 'jobbridge' : 'capacityx';

    const gatewayCandidates: MlGatewayCandidateInput[] = rawMatches.slice(0, 30).map((m) => ({
      candidateId: m.provider.id,
      eligible: m.eligible,
      deterministicScore: m.score,
      textSummary: `${m.provider.companyName} ${m.matchedProcesses.join(' ')} ${m.matchedMaterials.join(' ')}`,
      features: extractModuleCandidateFeatures(moduleMode, {
        candidateId: m.provider.id,
        eligible: m.eligible,
        deterministicScore: m.score,
        distanceKm: m.distanceKm,
        verifiedIdentity: true,
        gstVerified: m.provider.gstVerified,
        certificationsCount: m.provider.certifications.length,
        weeklyAvailableHours: m.provider.weeklyAvailableMachineHours,
        toleranceMarginMm: m.provider.tightestToleranceMm,
        leadTimeDays: m.provider.typicalLeadTimeDays,
        isNewSupplier: true,
      }),
    }));

    const mlRank = await rankWithOptionalMlGateway({
      module: moduleMode,
      query: `${String(req.body?.processId || '')} ${String(req.body?.materialId || '')}`.trim() || moduleMode,
      candidates: gatewayCandidates,
    });

    const matches =
      mlRank.backendUsed === 'fastapi_ml'
        ? reorderByIds(rawMatches, mlRank.orderedCandidateIds, (m) => m.provider.id)
        : rawMatches;

    res.json({
      matches,
      mlBackendUsed: mlRank.backendUsed,
      mlExplanations: mlRank.explanationsByCandidate,
      demoSandbox: caller.isDemoSession,
    });
  });

  router.post('/surplus', deps.requireVerifiedUserOrDemo, (req, res) => {
    const parsed = CreateSurplusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid surplus item payload.', details: parsed.error.flatten() });
      return;
    }
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string };
    const d = parsed.data;
    const coords = resolveClusterCoords(d.district, d.industrialArea);
    const now = new Date().toISOString();

    const item: SurplusExchangeItem = {
      id: `surplus-${isDemo ? 'demo-' : ''}${Date.now()}-${crypto.randomInt(100, 999)}`,
      ownerUid: authUser.uid,
      sellerName: d.sellerName.trim(),
      district: d.district,
      industrialArea: d.industrialArea,
      lat: coords.lat,
      lng: coords.lng,
      itemKind: d.itemKind,
      title: d.title.trim(),
      partNumberOrGrade: d.partNumberOrGrade.trim(),
      materialOrSpec: d.materialOrSpec.trim(),
      dimensionsSummary: d.dimensionsSummary.trim(),
      condition: d.condition,
      quantityAvailable: d.quantityAvailable,
      unit: d.unit.trim(),
      askingPriceInr: d.askingPriceInr,
      originalReferencePriceInr: d.originalReferencePriceInr ?? null,
      negotiable: d.negotiable,
      pickupTerms: d.pickupTerms.trim(),
      status: 'available',
      provenance: isDemo ? 'synthetic_demo' : 'supplier_submitted',
      isDemo,
      createdAt: now,
      updatedAt: now,
    };

    const store = getStore(isDemo);
    store.surplusItems = [item, ...store.surplusItems].slice(0, 200);
    persistIfLive(isDemo);
    res.status(201).json({ item, demoSandbox: isDemo });
  });

  router.post('/repairs/triage', async (req, res) => {
    const caller = await deps.resolveOptionalAuth(req);
    const symptomText = String(req.body?.symptomText || '').trim();
    if (!symptomText) {
      res.status(400).json({ error: 'Describe the machine fault or symptom to run advisory triage.' });
      return;
    }
    const pool = [...persistentState.resources, ...demoState.resources];
    const advice = analyzeRepairRequestAndMatch(pool, {
      symptomText,
      explicitCategory: req.body?.explicitCategory,
      district: req.body?.district,
    });

    const gatewayCandidates: MlGatewayCandidateInput[] = advice.matchedProviders.slice(0, 25).map((m) => ({
      candidateId: m.provider.id,
      eligible: true,
      deterministicScore: m.score,
      textSummary: `${m.provider.companyName} ${m.provider.repairCategories.join(' ')}`,
      features: extractModuleCandidateFeatures('servicegraph', {
        candidateId: m.provider.id,
        eligible: true,
        deterministicScore: m.score,
        distanceKm: m.distanceKm,
        gstVerified: m.provider.gstVerified,
        certificationsCount: m.provider.certifications.length,
        leadTimeDays: m.provider.responseSlaHours ? m.provider.responseSlaHours / 24 : 1,
        isNewSupplier: true,
      }),
    }));
    const mlRank = await rankWithOptionalMlGateway({
      module: 'servicegraph',
      query: symptomText,
      candidates: gatewayCandidates,
    });
    if (mlRank.backendUsed === 'fastapi_ml') {
      advice.matchedProviders = reorderByIds(
        advice.matchedProviders,
        mlRank.orderedCandidateIds,
        (m) => m.provider.id
      );
    }

    res.json({
      advice,
      mlBackendUsed: mlRank.backendUsed,
      demoSandbox: caller.isDemoSession,
    });
  });

  router.post('/repairs', deps.requireVerifiedUserOrDemo, (req, res) => {
    const parsed = CreateRepairRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid repair request.', details: parsed.error.flatten() });
      return;
    }
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string; email?: string };
    const d = parsed.data;
    const pool = [...persistentState.resources, ...demoState.resources];
    const advice = analyzeRepairRequestAndMatch(pool, {
      symptomText: d.symptomNotes,
      explicitCategory: d.explicitCategory,
      district: d.district,
    });
    const now = new Date().toISOString();

    const repairRequest: RepairServiceRequest = {
      id: `rep-${isDemo ? 'demo-' : ''}${Date.now()}-${crypto.randomInt(100, 999)}`,
      requesterUid: authUser.uid,
      requesterName: d.requesterName || authUser.email || 'Plant Maintenance Engineer',
      requesterOrg: d.requesterOrg.trim(),
      district: d.district,
      industrialArea: d.industrialArea,
      machineManufacturer: d.machineManufacturer.trim(),
      machineModel: d.machineModel.trim(),
      symptomNotes: d.symptomNotes.trim(),
      detectedCategory: advice.detectedCategory,
      urgency: d.urgency,
      advisorySummary: `${advice.categoryLabel}: ${advice.possibleFaultAreas[0]}`,
      advisoryDisclaimer: advice.advisoryNotice,
      suggestedChecklist: advice.inspectionChecklist,
      targetProviderIds:
        d.targetProviderIds.length > 0
          ? d.targetProviderIds
          : advice.matchedProviders.slice(0, 3).map((m) => m.provider.id),
      status: 'submitted',
      isDemo,
      createdAt: now,
      updatedAt: now,
    };

    const store = getStore(isDemo);
    store.repairRequests = [repairRequest, ...store.repairRequests].slice(0, 200);
    persistIfLive(isDemo);

    mlEventStore.recordEvent({
      eventCategory: 'rfq',
      eventType: 'repair_request_submitted',
      module: 'servicegraph',
      actorPseudoId: pseudonymizeActorId(authUser.uid),
      groupId: repairRequest.id,
      rfqId: repairRequest.id,
      querySanitized: d.symptomNotes,
      district: d.district,
      candidateIds: repairRequest.targetProviderIds,
      features: extractModuleCandidateFeatures('servicegraph', {
        candidateId: repairRequest.targetProviderIds[0] || repairRequest.id,
        eligible: true,
        deterministicScore: advice.matchedProviders[0]?.score ?? 65,
        distanceKm: advice.matchedProviders[0]?.distanceKm ?? null,
        isNewSupplier: true,
      }),
      outcomeStatus: 'pending_outcome',
      backendUsed: 'deterministic_ts',
      isDemo,
    });

    res.status(201).json({ repairRequest, advice, demoSandbox: isDemo });
  });

  router.post('/logistics', deps.requireVerifiedUserOrDemo, (req, res) => {
    const parsed = CreateLogisticsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid logistics capacity listing.', details: parsed.error.flatten() });
      return;
    }
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string };
    const d = parsed.data;
    const listing: LogisticsFleetListing = {
      id: `log-${isDemo ? 'demo-' : ''}${Date.now()}-${crypto.randomInt(100, 999)}`,
      ownerUid: authUser.uid,
      providerName: d.providerName.trim(),
      baseDistrict: d.baseDistrict,
      baseIndustrialArea: d.baseIndustrialArea,
      originCorridor: d.originCorridor.trim(),
      destinationCorridor: d.destinationCorridor.trim(),
      vehicleType: d.vehicleType,
      maxPayloadKg: d.maxPayloadKg,
      cargoBedLengthMm: d.cargoBedLengthMm,
      cargoBedWidthMm: d.cargoBedWidthMm,
      cargoBedHeightMm: d.cargoBedHeightMm,
      isReturnLoadAvailable: d.isReturnLoadAvailable,
      spareCapacityPercent: d.spareCapacityPercent ?? 100,
      availableFromDate: d.availableFromDate,
      rateBasisNote: d.rateBasisNote.trim(),
      provenance: isDemo ? 'synthetic_demo' : 'supplier_submitted',
      isDemo,
      updatedAt: new Date().toISOString(),
    };
    const store = getStore(isDemo);
    store.logisticsListings = [listing, ...store.logisticsListings].slice(0, 200);
    persistIfLive(isDemo);
    res.status(201).json({ listing, demoSandbox: isDemo });
  });

  router.post('/logistics/match', async (req, res) => {
    const caller = await deps.resolveOptionalAuth(req);
    const pool = [...persistentState.logisticsListings, ...demoState.logisticsListings];
    const rawMatches = matchLogisticsCapacity(pool, req.body || {});
    const gatewayCandidates: MlGatewayCandidateInput[] = rawMatches.slice(0, 30).map((m) => ({
      candidateId: m.listing.id,
      eligible: m.eligible,
      deterministicScore: m.score,
      textSummary: `${m.listing.providerName} ${m.listing.originCorridor} ${m.listing.destinationCorridor}`,
      features: extractModuleCandidateFeatures('loadmesh', {
        candidateId: m.listing.id,
        eligible: m.eligible,
        deterministicScore: m.score,
        distanceKm: m.estimatedRouteDistanceKm,
        isReturnLoad: m.listing.isReturnLoadAvailable,
        payloadUtilizationRatio: m.listing.spareCapacityPercent
          ? m.listing.spareCapacityPercent / 100
          : 0.5,
        isNewSupplier: true,
      }),
    }));

    const mlRank = await rankWithOptionalMlGateway({
      module: 'loadmesh',
      query: `${String(req.body?.origin || '')} to ${String(req.body?.destination || '')}`.trim() || 'freight',
      candidates: gatewayCandidates,
    });
    const matches =
      mlRank.backendUsed === 'fastapi_ml'
        ? reorderByIds(rawMatches, mlRank.orderedCandidateIds, (m) => m.listing.id)
        : rawMatches;

    res.json({
      matches,
      mlBackendUsed: mlRank.backendUsed,
      mlExplanations: mlRank.explanationsByCandidate,
      demoSandbox: caller.isDemoSession,
    });
  });

  router.post('/rfqs', deps.requireVerifiedUserOrDemo, (req, res) => {
    const parsed = CreateServiceRfqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid service RFQ payload.', details: parsed.error.flatten() });
      return;
    }
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string; email?: string };
    const d = parsed.data;
    const now = new Date().toISOString();
    const prefixMap = {
      part: 'PRT',
      manufacturing: 'MFG',
      surplus: 'SRP',
      job_work: 'JOB',
      repair: 'REP',
      logistics: 'LOG',
    };
    const moduleMap: Record<typeof d.module, IndiqModuleId> = {
      part: 'partdna',
      manufacturing: 'capacityx',
      surplus: 'surplusx',
      job_work: 'jobbridge',
      repair: 'servicegraph',
      logistics: 'loadmesh',
    };

    const rfq: ServiceRfqRecord = {
      id: `srfq-${isDemo ? 'demo-' : ''}${Date.now()}-${crypto.randomInt(100, 999)}`,
      rfqNumber: `INDQ-${prefixMap[d.module]}-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`,
      module: d.module,
      buyerUid: authUser.uid,
      buyerName: authUser.email || 'Authenticated Buyer',
      buyerOrg: d.buyerOrg.trim(),
      title: d.title.trim(),
      summarySpecs: d.summarySpecs,
      targetDistrict: d.targetDistrict,
      targetIndustrialArea: d.targetIndustrialArea,
      quantity: d.quantity,
      unit: d.unit.trim(),
      urgency: d.urgency,
      targetProviderIds: d.targetProviderIds,
      notes: d.notes.trim(),
      status: 'submitted',
      createdAt: now,
      updatedAt: now,
      isDemo,
    };

    const store = getStore(isDemo);
    store.serviceRfqs = [rfq, ...store.serviceRfqs].slice(0, 250);
    persistIfLive(isDemo);

    const modId = moduleMap[d.module];
    mlEventStore.recordEvent({
      eventCategory: 'rfq',
      eventType: 'service_rfq_created',
      module: modId,
      actorPseudoId: pseudonymizeActorId(authUser.uid),
      groupId: rfq.id,
      rfqId: rfq.id,
      querySanitized: d.title,
      district: d.targetDistrict,
      candidateIds: d.targetProviderIds,
      features: extractModuleCandidateFeatures(modId, {
        candidateId: d.targetProviderIds[0] || rfq.id,
        eligible: true,
        deterministicScore: 70,
        isNewSupplier: true,
      }),
      outcomeStatus: 'pending_outcome',
      backendUsed: 'deterministic_ts',
      isDemo,
    });

    res.status(201).json({ rfq, demoSandbox: isDemo });
  });

  router.post('/rfqs/:rfqId/quotes', deps.requireVerifiedUserOrDemo, (req, res) => {
    const parsed = CreateServiceQuoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quote payload.', details: parsed.error.flatten() });
      return;
    }
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string };
    const store = getStore(isDemo);
    const rfq = store.serviceRfqs.find((r) => r.id === req.params.rfqId);
    if (!rfq) {
      res.status(404).json({ error: 'Service RFQ not found.' });
      return;
    }
    if (!isDemo && rfq.buyerUid === authUser.uid) {
      res.status(403).json({ error: 'Buyers cannot submit a quotation on their own RFQ.' });
      return;
    }
    if (rfq.status === 'accepted' || rfq.status === 'completed' || rfq.status === 'cancelled') {
      res.status(409).json({ error: `Cannot quote RFQ in "${rfq.status}" status.` });
      return;
    }
    const d = parsed.data;
    const knownResource = store.resources.find((r) => r.id === d.providerId);
    const knownFleet = store.logisticsListings.find((l) => l.id === d.providerId);
    const knownProvider = knownResource ?? knownFleet;
    if (!isDemo && knownProvider?.ownerUid && knownProvider.ownerUid !== authUser.uid) {
      res.status(403).json({ error: 'You cannot submit a quote on behalf of another organization resource.' });
      return;
    }
    const canonicalProviderName = knownResource?.companyName || knownFleet?.providerName || d.providerName.trim();
    const now = new Date().toISOString();
    const quote: ServiceQuoteRecord = {
      id: `sqt-${isDemo ? 'demo-' : ''}${Date.now()}-${crypto.randomInt(100, 999)}`,
      rfqId: rfq.id,
      rfqNumber: rfq.rfqNumber,
      module: rfq.module,
      providerUid: authUser.uid,
      providerId: d.providerId,
      providerName: canonicalProviderName,
      quotedPriceInr: d.quotedPriceInr,
      leadTimeDescription: d.leadTimeDescription.trim(),
      technicalNotes: d.technicalNotes.trim(),
      status: 'submitted',
      createdAt: now,
      updatedAt: now,
      isDemo,
    };
    rfq.status = 'quoted';
    rfq.updatedAt = now;
    store.serviceQuotes = [quote, ...store.serviceQuotes].slice(0, 250);
    persistIfLive(isDemo);

    const moduleMap: Record<ServiceRfqRecord['module'], IndiqModuleId> = {
      part: 'partdna',
      manufacturing: 'capacityx',
      surplus: 'surplusx',
      job_work: 'jobbridge',
      repair: 'servicegraph',
      logistics: 'loadmesh',
    };
    const modId = moduleMap[rfq.module];
    mlEventStore.recordEvent({
      recordKind: 'telemetry',
      eventCategory: 'quotation',
      eventType: 'service_quote_submitted',
      module: modId,
      actorPseudoId: pseudonymizeActorId(authUser.uid),
      groupId: rfq.id,
      sourceEntityType: 'service_quote',
      sourceEntityId: quote.id,
      rfqId: rfq.id,
      supplierId: d.providerId,
      district: rfq.targetDistrict,
      features: extractModuleCandidateFeatures(modId, {
        candidateId: d.providerId,
        eligible: true,
        deterministicScore: 78,
        verifiedIdentity: Boolean(knownProvider),
        isNewSupplier: !knownProvider,
      }),
      outcomeStatus: 'pending_outcome',
      verificationStatus: 'not_applicable',
      trainingEligible: false,
      numericOutcome: d.quotedPriceInr,
      backendUsed: 'deterministic_ts',
      isDemo,
    });

    res.status(201).json({ quote, rfq, demoSandbox: isDemo });
  });

  router.patch('/quotes/:quoteId/accept', deps.requireVerifiedUserOrDemo, (req, res) => {
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string };
    const store = getStore(isDemo);
    const quote = store.serviceQuotes.find((q) => q.id === req.params.quoteId);
    if (!quote) {
      res.status(404).json({ error: 'Service quote not found.' });
      return;
    }
    if (quote.status !== 'submitted') {
      res.status(409).json({ error: `Service quote is already "${quote.status}" and cannot be accepted again.` });
      return;
    }
    const rfq = store.serviceRfqs.find((r) => r.id === quote.rfqId);
    if (!rfq) {
      res.status(404).json({ error: 'Associated RFQ not found.' });
      return;
    }
    if (rfq.status === 'accepted' || rfq.status === 'completed' || rfq.status === 'cancelled') {
      res.status(409).json({ error: `Associated RFQ is already "${rfq.status}".` });
      return;
    }
    if (!isDemo && rfq.buyerUid !== authUser.uid) {
      res.status(403).json({ error: 'Only the originating buyer can accept a quote.' });
      return;
    }
    const now = new Date().toISOString();
    quote.status = 'accepted';
    quote.updatedAt = now;
    rfq.status = 'accepted';
    rfq.updatedAt = now;

    // Label competing submitted quotes on the same RFQ explicitly as not selected
    const competingDeclined = store.serviceQuotes.filter(
      (q) => q.rfqId === rfq.id && q.id !== quote.id && q.status === 'submitted'
    );
    for (const comp of competingDeclined) {
      comp.status = 'rejected';
      comp.updatedAt = now;
    }

    persistIfLive(isDemo);

    const moduleMap: Record<ServiceRfqRecord['module'], IndiqModuleId> = {
      part: 'partdna',
      manufacturing: 'capacityx',
      surplus: 'surplusx',
      job_work: 'jobbridge',
      repair: 'servicegraph',
      logistics: 'loadmesh',
    };
    const modId = moduleMap[rfq.module];
    const isVerifiedWinner =
      store.resources.some((r) => r.id === quote.providerId) ||
      store.logisticsListings.some((l) => l.id === quote.providerId);

    mlEventStore.recordEvent(
      {
        recordKind: 'verified_outcome',
        eventCategory: 'transaction',
        eventType: 'service_quote_outcome',
        module: modId,
        actorPseudoId: pseudonymizeActorId(authUser.uid),
        groupId: rfq.id,
        transactionKey: `${modId}:service_quote:${quote.id}:${quote.providerId}`,
        sourceEntityType: 'service_quote',
        sourceEntityId: quote.id,
        rfqId: rfq.id,
        supplierId: quote.providerId,
        district: rfq.targetDistrict,
        features: extractModuleCandidateFeatures(modId, {
          candidateId: quote.providerId,
          eligible: true,
          deterministicScore: 86,
          verifiedIdentity: isVerifiedWinner,
        }),
        outcomeStatus: 'positive',
        verificationStatus: isVerifiedWinner ? 'verified' : 'manual_verification_required',
        businessStatus: 'accepted',
        trainingEligible: !isDemo && isVerifiedWinner,
        numericOutcome: quote.quotedPriceInr,
        outcomeReason: 'service_quote_accepted',
        backendUsed: 'deterministic_ts',
        isDemo,
      },
      { enforceOutcomeUniqueness: true }
    );

    for (const comp of competingDeclined) {
      const isVerifiedComp =
        store.resources.some((r) => r.id === comp.providerId) ||
        store.logisticsListings.some((l) => l.id === comp.providerId);
      mlEventStore.recordEvent(
        {
          recordKind: 'verified_outcome',
          eventCategory: 'transaction',
          eventType: 'service_quote_outcome',
          module: modId,
          actorPseudoId: pseudonymizeActorId(authUser.uid),
          groupId: rfq.id,
          transactionKey: `${modId}:service_quote:${comp.id}:${comp.providerId}`,
          sourceEntityType: 'service_quote',
          sourceEntityId: comp.id,
          rfqId: rfq.id,
          supplierId: comp.providerId,
          district: rfq.targetDistrict,
          features: extractModuleCandidateFeatures(modId, {
            candidateId: comp.providerId,
            eligible: true,
            deterministicScore: 72,
            verifiedIdentity: isVerifiedComp,
          }),
          outcomeStatus: 'negative',
          verificationStatus: isVerifiedComp ? 'verified' : 'manual_verification_required',
          businessStatus: 'rejected',
          trainingEligible: !isDemo && isVerifiedComp,
          numericOutcome: comp.quotedPriceInr,
          outcomeReason: 'competing_quote_selected',
          backendUsed: 'deterministic_ts',
          isDemo,
        },
        { enforceOutcomeUniqueness: true }
      );
    }

    res.json({ quote, rfq, demoSandbox: isDemo });
  });

  router.patch('/rfqs/:rfqId/status', deps.requireVerifiedUserOrDemo, (req, res) => {
    const statusSchema = z.object({
      status: z.enum(['completed', 'cancelled']),
      reason: z.string().min(5).max(300).optional(),
    });
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid RFQ status update payload.' });
      return;
    }
    const isDemo = Boolean(res.locals.isDemoSession);
    const authUser = res.locals.authUser as { uid: string };
    const store = getStore(isDemo);
    const rfq = store.serviceRfqs.find((r) => r.id === req.params.rfqId);
    if (!rfq) {
      res.status(404).json({ error: 'Service RFQ not found.' });
      return;
    }
    const acceptedQuote = store.serviceQuotes.find((q) => q.rfqId === rfq.id && q.status === 'accepted');
    if (
      !isDemo &&
      rfq.buyerUid !== authUser.uid &&
      (!acceptedQuote || acceptedQuote.providerUid !== authUser.uid)
    ) {
      res.status(403).json({ error: 'Forbidden: only verified RFQ buyer or accepted provider can update status.' });
      return;
    }
    if (parsed.data.status === 'completed' && rfq.status !== 'accepted') {
      res.status(409).json({ error: 'Only an accepted service RFQ with an active provider can be marked completed.' });
      return;
    }
    if (rfq.status === 'completed' || rfq.status === 'cancelled') {
      res.status(409).json({ error: `Service RFQ is already "${rfq.status}".` });
      return;
    }

    rfq.status = parsed.data.status;
    rfq.updatedAt = new Date().toISOString();
    persistIfLive(isDemo);

    const moduleMap: Record<ServiceRfqRecord['module'], IndiqModuleId> = {
      part: 'partdna',
      manufacturing: 'capacityx',
      surplus: 'surplusx',
      job_work: 'jobbridge',
      repair: 'servicegraph',
      logistics: 'loadmesh',
    };
    const modId = moduleMap[rfq.module];

    if (parsed.data.status === 'cancelled') {
      // Cancellations are tracked explicitly and excluded from supervised binary training
      mlEventStore.recordEvent({
        recordKind: 'verified_outcome',
        eventCategory: 'transaction',
        eventType: 'service_rfq_cancelled',
        module: modId,
        actorPseudoId: pseudonymizeActorId(authUser.uid),
        groupId: rfq.id,
        transactionKey: `${modId}:service_rfq:${rfq.id}:${acceptedQuote?.providerId || 'none'}`,
        sourceEntityType: 'service_rfq',
        sourceEntityId: rfq.id,
        rfqId: rfq.id,
        supplierId: acceptedQuote?.providerId,
        outcomeStatus: 'cancelled',
        verificationStatus: 'verified',
        businessStatus: 'cancelled',
        trainingEligible: false,
        outcomeReason: parsed.data.reason || 'rfq_cancelled_by_buyer',
        backendUsed: 'deterministic_ts',
        isDemo,
      });
    }

    res.json({ rfq, demoSandbox: isDemo });
  });

  router.get('/trustmesh/:resourceId', async (req, res) => {
    const caller = await deps.resolveOptionalAuth(req);
    const allResources = [...persistentState.resources, ...demoState.resources];
    const target = allResources.find((r) => r.id === req.params.resourceId);
    if (!target) {
      res.status(404).json({ error: 'Resource profile not found.' });
      return;
    }
    const completedOrders = getStore(caller.isDemoSession).serviceRfqs.filter(
      (r) => r.status === 'completed' && r.targetProviderIds.includes(target.id)
    ).length;
    res.json({ profile: buildTrustMeshFromResource(target, completedOrders) });
  });

  router.get('/ml-telemetry', deps.requireVerifiedUserOrDemo, async (req, res) => {
    const isDemo = Boolean(res.locals.isDemoSession);
    const store = getStore(isDemo);
    const health = await probeFastApiMlHealth();
    const dataSummary = mlEventStore.getDataSummary();
    res.json({
      mlServiceConfigured: health.configured,
      mlServiceReachable: health.reachable,
      modelWeightsLoaded: health.weightsLoaded,
      honestStatus: health.honestStatus,
      fallbackMode: 'deterministic_typescript',
      disclaimer:
        'Privacy-minimized query and outcome telemetry collected for supervised training. Zero fabricated accuracy scores are reported until real labeled outcomes pass evaluation.',
      productionLabeledSamples: dataSummary.labeledOutcomesTotal,
      demoSessionEventsExcluded: dataSummary.demoEventsIsolated,
      eventCount: isDemo ? store.mlEvents.length : dataSummary.productionEventsTotal,
      recentEvents: store.mlEvents.slice(0, 25),
    });
  });

  return {
    router,
    resetDemoNetworkState: () => {
      demoState = buildInitialDemoNetworkState();
      mlEventStore.clearDemoEvents();
    },
    getLiveStateSnapshot: () => persistentState,
    getDemoStateSnapshot: () => demoState,
  };
}
