import { haversineDistanceKm, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import {
  INDUSTRIAL_MATERIAL_META,
  MANUFACTURING_PROCESS_META,
  REPAIR_CATEGORY_META,
  VEHICLE_TYPE_META,
} from './industrialTaxonomy';
import type {
  CapabilityMatchResult,
  CompanyResourceProfile,
  IndustrialMaterialId,
  LogisticsFleetListing,
  LogisticsMatchResult,
  ManufacturingProcessId,
  RepairAdvisorResult,
  RepairCategoryId,
  SurplusExchangeItem,
} from '../types/network';

export interface CapabilityMatchCriteria {
  moduleMode?: 'capacityx' | 'jobbridge' | 'both';
  processId?: ManufacturingProcessId | null;
  materialId?: IndustrialMaterialId | null;
  requiredLengthMm?: number | null;
  requiredWidthMm?: number | null;
  requiredHeightMm?: number | null;
  requiredToleranceMm?: number | null;
  quantity?: number | null;
  district?: string | null;
  buyerLat?: number | null;
  buyerLng?: number | null;
}

/**
 * Capability-based matcher for CAPACITYX & JOBBRIDGE operating on the unified
 * CompanyResourceProfile pool. Explicitly validates tolerances, envelopes,
 * materials, and processes rather than keyword guessing.
 */
export function matchManufacturingCapabilities(
  providers: CompanyResourceProfile[],
  criteria: CapabilityMatchCriteria
): CapabilityMatchResult[] {
  const mode = criteria.moduleMode ?? 'both';
  const filteredPool = providers.filter((p) => {
    if (mode === 'capacityx') return p.supportsCapacityX;
    if (mode === 'jobbridge') return p.supportsJobBridge;
    return p.supportsCapacityX || p.supportsJobBridge;
  });

  const results: CapabilityMatchResult[] = filteredPool.map((provider) => {
    const rejectionReasons: string[] = [];
    const warnings: string[] = [];
    const matchedProcesses: string[] = [];
    const matchedMaterials: string[] = [];
    let score = 50;

    if (criteria.processId) {
      if (provider.processes.includes(criteria.processId)) {
        score += 20;
        matchedProcesses.push(MANUFACTURING_PROCESS_META[criteria.processId].label);
      } else {
        rejectionReasons.push(
          `Facility does not list ${MANUFACTURING_PROCESS_META[criteria.processId].label}.`
        );
      }
    } else {
      matchedProcesses.push(
        ...provider.processes.slice(0, 3).map((p) => MANUFACTURING_PROCESS_META[p].shortLabel)
      );
    }

    if (criteria.materialId) {
      if (provider.materials.includes(criteria.materialId)) {
        score += 15;
        matchedMaterials.push(INDUSTRIAL_MATERIAL_META[criteria.materialId].label);
      } else {
        rejectionReasons.push(
          `Material ${INDUSTRIAL_MATERIAL_META[criteria.materialId].label} is not supported in declared capabilities.`
        );
      }
    } else {
      matchedMaterials.push(
        ...provider.materials.slice(0, 3).map((m) => INDUSTRIAL_MATERIAL_META[m].label)
      );
    }

    // Machine-level or facility-level envelope check
    const targetMachines = criteria.processId
      ? provider.machines.filter((m) => m.processId === criteria.processId)
      : provider.machines;

    const effectiveMaxL =
      targetMachines.length > 0
        ? Math.max(...targetMachines.map((m) => m.maxLengthMm))
        : provider.maxEnvelopeMm.length;
    const effectiveMaxW =
      targetMachines.length > 0
        ? Math.max(...targetMachines.map((m) => m.maxWidthMm))
        : provider.maxEnvelopeMm.width;
    const effectiveMaxH =
      targetMachines.length > 0
        ? Math.max(...targetMachines.map((m) => m.maxHeightMm))
        : provider.maxEnvelopeMm.height;
    const effectiveMinTol =
      targetMachines.length > 0
        ? Math.min(...targetMachines.map((m) => m.minToleranceMm))
        : provider.tightestToleranceMm;

    if (criteria.requiredLengthMm && criteria.requiredLengthMm > effectiveMaxL) {
      rejectionReasons.push(
        `Requested length ${criteria.requiredLengthMm} mm exceeds max machine envelope ${effectiveMaxL} mm.`
      );
    }
    if (criteria.requiredWidthMm && criteria.requiredWidthMm > effectiveMaxW) {
      rejectionReasons.push(
        `Requested width ${criteria.requiredWidthMm} mm exceeds max machine envelope ${effectiveMaxW} mm.`
      );
    }
    if (criteria.requiredHeightMm && criteria.requiredHeightMm > effectiveMaxH) {
      rejectionReasons.push(
        `Requested height/thickness ${criteria.requiredHeightMm} mm exceeds max envelope ${effectiveMaxH} mm.`
      );
    }
    if (criteria.requiredToleranceMm && effectiveMinTol > criteria.requiredToleranceMm) {
      rejectionReasons.push(
        `Required tolerance ±${criteria.requiredToleranceMm} mm is tighter than declared shop tolerance ±${effectiveMinTol} mm.`
      );
    } else if (criteria.requiredToleranceMm) {
      score += 10;
    }

    if (criteria.quantity && criteria.quantity > 0) {
      if (criteria.quantity < provider.minBatchQty) {
        warnings.push(`Requested qty (${criteria.quantity}) is below typical MOQ (${provider.minBatchQty}). Confirm setup surcharge.`);
        score -= 5;
      } else if (criteria.quantity > provider.maxBatchQty) {
        warnings.push(`Requested qty (${criteria.quantity}) exceeds standard single-batch ceiling (${provider.maxBatchQty}).`);
        score -= 5;
      } else {
        score += 5;
      }
    }

    let distanceKm: number | null = null;
    if (criteria.buyerLat != null && criteria.buyerLng != null) {
      distanceKm = Number(
        haversineDistanceKm(criteria.buyerLat, criteria.buyerLng, provider.lat, provider.lng).toFixed(1)
      );
      if (distanceKm <= 35) score += 10;
      else if (distanceKm <= 100) score += 5;
    }

    if (
      criteria.district &&
      criteria.district !== 'All' &&
      provider.district.toLowerCase() === criteria.district.toLowerCase()
    ) {
      score += 8;
    }

    if (provider.gstVerified) score += 4;
    if (provider.isDemo) warnings.push('Demo Sandbox Capability Record — verify real availability prior to PO.');

    const eligible = rejectionReasons.length === 0;
    const boundedScore = Math.max(0, Math.min(100, eligible ? score : Math.min(score, 39)));

    const explanation = eligible
      ? `Matches declared capability (${matchedProcesses.join(', ') || 'multi-process'}) with envelope up to ${effectiveMaxL}×${effectiveMaxW}×${effectiveMaxH} mm and ±${effectiveMinTol} mm tolerance.`
      : `Ineligible under current constraints: ${rejectionReasons[0]}`;

    return {
      provider,
      eligible,
      score: boundedScore,
      distanceKm,
      matchedProcesses,
      matchedMaterials,
      rejectionReasons,
      warnings,
      explanation,
    };
  });

  return results.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
  });
}

export function matchSurplusItems(
  items: SurplusExchangeItem[],
  query: string,
  options?: {
    district?: string;
    itemKind?: SurplusExchangeItem['itemKind'] | 'all';
    buyerLat?: number | null;
    buyerLng?: number | null;
  }
): Array<{ item: SurplusExchangeItem; score: number; distanceKm: number | null; reasons: string[] }> {
  const q = query.trim().toLowerCase();
  const tokens = q.split(/[\s,;/]+/).filter((t) => t.length >= 2);

  return items
    .filter((item) => item.status === 'available')
    .filter((item) =>
      options?.district && options.district !== 'All'
        ? item.district.toLowerCase() === options.district.toLowerCase()
        : true
    )
    .filter((item) =>
      options?.itemKind && options.itemKind !== 'all' ? item.itemKind === options.itemKind : true
    )
    .map((item) => {
      const haystack = `${item.title} ${item.partNumberOrGrade} ${item.materialOrSpec} ${item.dimensionsSummary} ${item.district} ${item.industrialArea}`.toLowerCase();
      let score = 40;
      const reasons: string[] = [];

      if (tokens.length > 0) {
        const hits = tokens.filter((t) => haystack.includes(t));
        score += Math.min(45, hits.length * 15);
        if (hits.length > 0) reasons.push(`Matches terms: ${hits.slice(0, 4).join(', ')}`);
      } else {
        score += 20;
      }

      if (item.originalReferencePriceInr && item.askingPriceInr < item.originalReferencePriceInr) {
        const pct = Math.round(
          ((item.originalReferencePriceInr - item.askingPriceInr) / item.originalReferencePriceInr) * 100
        );
        if (pct > 0) reasons.push(`${pct}% below reference cost`);
        score += 10;
      }

      let distanceKm: number | null = null;
      if (options?.buyerLat != null && options?.buyerLng != null) {
        distanceKm = Number(
          haversineDistanceKm(options.buyerLat, options.buyerLng, item.lat, item.lng).toFixed(1)
        );
        if (distanceKm <= 40) score += 10;
      }

      return { item, score: Math.min(100, score), distanceKm, reasons };
    })
    .filter((entry) => (tokens.length === 0 ? true : entry.score >= 50))
    .sort((a, b) => b.score - a.score || (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
}

export function detectRepairCategoryFromSymptoms(text: string): RepairCategoryId {
  const lower = text.toLowerCase();
  let bestCat: RepairCategoryId = 'hydraulic_press_valve';
  let bestHits = 0;

  for (const meta of Object.values(REPAIR_CATEGORY_META)) {
    const hits = meta.keywords.reduce((acc, kw) => (lower.includes(kw) ? acc + 1 : acc), 0);
    if (hits > bestHits) {
      bestHits = hits;
      bestCat = meta.id;
    }
  }
  return bestCat;
}

export function analyzeRepairRequestAndMatch(
  providers: CompanyResourceProfile[],
  input: {
    symptomText: string;
    explicitCategory?: RepairCategoryId | null;
    district?: string | null;
    buyerLat?: number | null;
    buyerLng?: number | null;
  }
): RepairAdvisorResult {
  const detectedCategory =
    input.explicitCategory || detectRepairCategoryFromSymptoms(input.symptomText);
  const meta = REPAIR_CATEGORY_META[detectedCategory];

  const matchedProviders = providers
    .filter((p) => p.supportsServiceGraph)
    .map((provider) => {
      const reasons: string[] = [];
      let score = 45;
      if (provider.repairCategories.includes(detectedCategory)) {
        score += 35;
        reasons.push(`Covers ${meta.label}`);
      } else {
        score -= 20;
      }
      if (provider.onSiteFieldVisit) {
        score += 8;
        reasons.push('On-site breakdown visit available');
      }
      if (provider.responseSlaHours !== null) {
        reasons.push(`Declared response target: ${provider.responseSlaHours}h`);
        if (provider.responseSlaHours <= 4) score += 6;
      }
      if (
        input.district &&
        input.district !== 'All' &&
        provider.district.toLowerCase() === input.district.toLowerCase()
      ) {
        score += 8;
        reasons.push(`Located in ${provider.district}`);
      }
      let distanceKm: number | null = null;
      if (input.buyerLat != null && input.buyerLng != null) {
        distanceKm = Number(
          haversineDistanceKm(input.buyerLat, input.buyerLng, provider.lat, provider.lng).toFixed(1)
        );
      }
      return {
        provider,
        distanceKm,
        score: Math.max(0, Math.min(100, score)),
        reasons,
      };
    })
    .filter((m) => m.provider.repairCategories.includes(detectedCategory) || m.score >= 45)
    .sort((a, b) => b.score - a.score || (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

  return {
    advisoryNotice:
      'Advisory symptom guidance only — NOT a confirmed mechanical or electrical diagnosis. Lock out power/hydraulics (LOTO) and confirm with a qualified technician on site.',
    detectedCategory,
    categoryLabel: meta.label,
    possibleFaultAreas: meta.advisoryFaultAreas,
    inspectionChecklist: meta.inspectionChecklist,
    matchedProviders,
  };
}

function findAreaCoords(label: string): { lat: number; lng: number } | null {
  const lower = label.toLowerCase().trim();
  if (!lower) return null;
  const tokens = lower.split(/[\s,/()-]+/).filter((t) => t.length >= 3);
  const area = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => {
    const hay = `${a.name} ${a.city} ${a.district}`.toLowerCase();
    return hay.includes(lower) || tokens.some((tok) => hay.includes(tok));
  });
  return area ? { lat: area.lat, lng: area.lng } : null;
}

export function matchLogisticsCapacity(
  listings: LogisticsFleetListing[],
  criteria: {
    origin?: string;
    destination?: string;
    weightKg?: number | null;
    loadLengthMm?: number | null;
    loadWidthMm?: number | null;
    loadHeightMm?: number | null;
    returnLoadOnly?: boolean;
  }
): LogisticsMatchResult[] {
  const origCoords = criteria.origin ? findAreaCoords(criteria.origin) : null;
  const destCoords = criteria.destination ? findAreaCoords(criteria.destination) : null;
  const estimatedRouteDistanceKm =
    origCoords && destCoords
      ? Math.round(haversineDistanceKm(origCoords.lat, origCoords.lng, destCoords.lat, destCoords.lng))
      : null;

  const origLower = (criteria.origin || '').trim().toLowerCase();
  const destLower = (criteria.destination || '').trim().toLowerCase();

  return listings
    .filter((l) => (criteria.returnLoadOnly ? l.isReturnLoadAvailable : true))
    .map((listing) => {
      const rejectionReasons: string[] = [];
      const reasons: string[] = [];
      let score = 50;
      const vehicleMeta = VEHICLE_TYPE_META[listing.vehicleType];

      if (criteria.weightKg && criteria.weightKg > listing.maxPayloadKg) {
        rejectionReasons.push(
          `Shipment weight ${criteria.weightKg} kg exceeds ${vehicleMeta.label} limit (${listing.maxPayloadKg} kg).`
        );
      } else if (criteria.weightKg) {
        score += 15;
        reasons.push(`Payload fits (${criteria.weightKg} / ${listing.maxPayloadKg} kg cap)`);
      }

      if (criteria.loadLengthMm && criteria.loadLengthMm > listing.cargoBedLengthMm) {
        rejectionReasons.push(`Cargo length ${criteria.loadLengthMm} mm exceeds bed length ${listing.cargoBedLengthMm} mm.`);
      }
      if (criteria.loadWidthMm && criteria.loadWidthMm > listing.cargoBedWidthMm) {
        rejectionReasons.push(`Cargo width ${criteria.loadWidthMm} mm exceeds bed width ${listing.cargoBedWidthMm} mm.`);
      }
      if (criteria.loadHeightMm && criteria.loadHeightMm > listing.cargoBedHeightMm) {
        rejectionReasons.push(`Cargo height ${criteria.loadHeightMm} mm exceeds bed height ${listing.cargoBedHeightMm} mm.`);
      }

      const routeHaystack = `${listing.baseDistrict} ${listing.baseIndustrialArea} ${listing.originCorridor} ${listing.destinationCorridor}`.toLowerCase();
      if (origLower && (routeHaystack.includes(origLower) || origLower.includes(listing.baseDistrict.toLowerCase()))) {
        score += 18;
        reasons.push(`Origin matches ${listing.originCorridor}`);
      }
      if (destLower && routeHaystack.includes(destLower)) {
        score += 18;
        reasons.push(`Destination matches ${listing.destinationCorridor}`);
      }
      if (listing.isReturnLoadAvailable) {
        score += 8;
        reasons.push(`Return / spare load space available (${listing.spareCapacityPercent ?? 'open'}%)`);
      }

      const eligible = rejectionReasons.length === 0;
      return {
        listing,
        eligible,
        score: eligible ? Math.min(100, score) : 25,
        estimatedRouteDistanceKm,
        rejectionReasons,
        reasons,
        disclaimer:
          'Estimated corridor match & straight-line distance only. Live GPS telemetry is not connected; confirm pickup gate-pass & freight quote with carrier.',
      };
    })
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.score - a.score;
    });
}
