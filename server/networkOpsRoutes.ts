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
  LogisticsFleetListing,
  RepairServiceRequest,
  ServiceQuoteRecord,
  ServiceRfqRecord,
  SurplusExchangeItem,
} from '../src/types/network';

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

async function queryOptionalMlService(payload: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const mlUrl = (process.env.ML_SERVICE_URL || '').trim().replace(/\/+$/, '');
  if (!mlUrl) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1600);
    const res = await fetch(`${mlUrl}/rank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function createNetworkOpsRouter(deps: NetworkOpsAuthDeps): {
  router: express.Router;
  resetDemoNetworkState: () => void;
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

    res.json({
      demoSandbox: caller.isDemoSession,
      mlServiceConfigured: Boolean(process.env.ML_SERVICE_URL?.trim()),
      mlServiceStatus: process.env.ML_SERVICE_URL?.trim()
        ? 'external_fastapi_configured'
        : 'deterministic_typescript_fallback',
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

    const resources = caller.isDemoSession
      ? [...persistentState.resources, ...demoState.resources]
      : [...persistentState.resources, ...demoState.resources];
    const surplusItems = caller.isDemoSession
      ? [...persistentState.surplusItems, ...demoState.surplusItems]
      : [...persistentState.surplusItems, ...demoState.surplusItems];
    const logisticsListings = caller.isDemoSession
      ? [...persistentState.logisticsListings, ...demoState.logisticsListings]
      : [...persistentState.logisticsListings, ...demoState.logisticsListings];

    const result = runUnifiedNetworkSearch(query, {
      resources,
      surplusItems,
      logisticsListings,
    });

    const mlRemote = await queryOptionalMlService({ query, module: result.detection.primaryModule });
    if (mlRemote) {
      result.mlBackendUsed = 'fastapi_ml';
    }

    const store = getStore(caller.isDemoSession);
    store.mlEvents = [
      {
        id: `mle-${Date.now()}-${crypto.randomInt(100, 999)}`,
        eventType: 'unified_search' as const,
        module: result.detection.primaryModule,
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

    res.json({ ...result, mlRemoteNote: mlRemote ?? null });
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
    const pool = [
      ...persistentState.resources,
      ...demoState.resources,
    ];
    const matches = matchManufacturingCapabilities(pool, req.body || {});
    res.json({ matches, demoSandbox: caller.isDemoSession });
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
    res.json({ advice, demoSandbox: caller.isDemoSession });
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
    const matches = matchLogisticsCapacity(pool, req.body || {});
    res.json({ matches, demoSandbox: caller.isDemoSession });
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
    const d = parsed.data;
    const now = new Date().toISOString();
    const quote: ServiceQuoteRecord = {
      id: `sqt-${isDemo ? 'demo-' : ''}${Date.now()}-${crypto.randomInt(100, 999)}`,
      rfqId: rfq.id,
      rfqNumber: rfq.rfqNumber,
      module: rfq.module,
      providerUid: authUser.uid,
      providerId: d.providerId,
      providerName: d.providerName.trim(),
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
    const rfq = store.serviceRfqs.find((r) => r.id === quote.rfqId);
    if (!rfq) {
      res.status(404).json({ error: 'Associated RFQ not found.' });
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
    persistIfLive(isDemo);
    res.json({ quote, rfq, demoSandbox: isDemo });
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

  router.get('/ml-telemetry', deps.requireVerifiedUserOrDemo, (req, res) => {
    const isDemo = Boolean(res.locals.isDemoSession);
    const store = getStore(isDemo);
    res.json({
      mlServiceConfigured: Boolean(process.env.ML_SERVICE_URL?.trim()),
      fallbackMode: 'deterministic_typescript',
      disclaimer:
        'Anonymized query and outcome telemetry collected for future model training. Zero fabricated accuracy scores are reported until real labeled outcomes are evaluated.',
      eventCount: store.mlEvents.length,
      recentEvents: store.mlEvents.slice(0, 25),
    });
  });

  return {
    router,
    resetDemoNetworkState: () => {
      demoState = buildInitialDemoNetworkState();
    },
  };
}
