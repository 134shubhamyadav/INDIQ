import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { INITIAL_CATALOG_PARTS } from '../data/catalogParts';
import {
  INDUSTRIAL_MATERIAL_META,
  INITIAL_DEMO_LOGISTICS_LISTINGS,
  INITIAL_DEMO_RESOURCE_PROFILES,
  INITIAL_DEMO_SURPLUS_ITEMS,
  REPAIR_CATEGORY_META,
} from './industrialTaxonomy';
import {
  analyzeRepairRequestAndMatch,
  matchLogisticsCapacity,
  matchManufacturingCapabilities,
  matchSurplusItems,
} from './networkMatchingEngine';
import { runMultiStagePartMatching } from './matchingEngine';
import type {
  CompanyResourceProfile,
  IndiqModuleId,
  IndustrialMaterialId,
  LogisticsFleetListing,
  ManufacturingProcessId,
  RepairCategoryId,
  SurplusExchangeItem,
  UnifiedSearchDetection,
  UnifiedSearchResponse,
} from '../types/network';

const AREA_ALIASES: Array<{ keywords: string[]; label: string; district: string; lat: number; lng: number }> = [
  ...MAHARASHTRA_INDUSTRIAL_AREAS.map((a) => ({
    keywords: [a.name.toLowerCase(), a.city.toLowerCase(), a.district.toLowerCase()],
    label: a.name,
    district: a.district,
    lat: a.lat,
    lng: a.lng,
  })),
  { keywords: ['bhandup', 'mulund', 'kanjurmarg'], label: 'Bhandup / LBS Industrial Belt', district: 'Mumbai Suburban', lat: 19.1489, lng: 72.9371 },
  { keywords: ['bhosari', 'pimpri', 'chinchwad', 'pcmc'], label: 'Bhosari / Pimpri-Chinchwad MIDC', district: 'Pune', lat: 18.6279, lng: 73.8442 },
  { keywords: ['chakan'], label: 'Chakan MIDC Phase II', district: 'Pune', lat: 18.7606, lng: 73.8636 },
  { keywords: ['waluj'], label: 'Waluj MIDC', district: 'Chhatrapati Sambhajinagar', lat: 19.8322, lng: 75.2392 },
  { keywords: ['ambad', 'satpur'], label: 'Ambad / Satpur MIDC', district: 'Nashik', lat: 19.9574, lng: 73.7399 },
];

function detectLocationsInQuery(query: string): {
  origin: UnifiedSearchDetection['detectedLocation'];
  destination: UnifiedSearchDetection['detectedDestination'];
} {
  const lower = query.toLowerCase();
  const fromToMatch = lower.match(/\bfrom\s+([a-z\s]{3,28}?)\s+to\s+([a-z\s]{3,28})(?:\b|$)/i);

  const findMatch = (text: string) => {
    for (const entry of AREA_ALIASES) {
      for (const kw of entry.keywords) {
        if (kw.length >= 4 && text.includes(kw)) {
          return { label: entry.label, district: entry.district, lat: entry.lat, lng: entry.lng };
        }
      }
    }
    return null;
  };

  if (fromToMatch) {
    const orig = findMatch(fromToMatch[1]) || findMatch(lower);
    const dest = findMatch(fromToMatch[2]);
    return { origin: orig, destination: dest };
  }

  return { origin: findMatch(lower), destination: null };
}

function detectProcess(lower: string): ManufacturingProcessId | null {
  if (/\b(cnc|lathe|turning|shafting)\b/.test(lower)) return 'cnc_turning';
  if (/\b(vmc|milling|5-axis|4-axis|machining center)\b/.test(lower)) return 'cnc_milling_vmc';
  if (/\b(laser\s*cut|fiber\s*laser)\b/.test(lower)) return 'laser_cutting';
  if (/\b(plasma\s*cut)\b/.test(lower)) return 'plasma_cutting';
  if (/\b(weld|tig|mig|fabrication)\b/.test(lower)) return 'mig_tig_welding';
  if (/\b(sheet\s*metal|bending|press\s*brake)\b/.test(lower)) return 'sheet_metal_bending';
  if (/\b(mould|molding|injection)\b/.test(lower)) return 'injection_moulding';
  if (/\b(powder\s*coat|coating|galvaniz)\b/.test(lower)) return 'powder_coating';
  if (/\b(heat\s*treat|hardening|anneal)\b/.test(lower)) return 'heat_treatment';
  if (/\b(grinding|cylindrical|surface\s*grind)\b/.test(lower)) return 'cylindrical_grinding';
  if (/\b(casting|foundry)\b/.test(lower)) return 'sand_investment_casting';
  return null;
}

function detectMaterial(lower: string): IndustrialMaterialId | null {
  for (const meta of Object.values(INDUSTRIAL_MATERIAL_META)) {
    if (meta.aliases.some((alias) => lower.includes(alias))) {
      return meta.id;
    }
  }
  return null;
}

function detectRepairCategory(lower: string): RepairCategoryId | null {
  for (const meta of Object.values(REPAIR_CATEGORY_META)) {
    if (meta.keywords.some((kw) => lower.includes(kw))) {
      return meta.id;
    }
  }
  return null;
}

/**
 * Classifies natural-language industrial queries across all 7 INDIQ modules,
 * extracts structured filters, and never falls back to fake results.
 */
export function detectUnifiedSearchIntent(rawQuery: string): UnifiedSearchDetection {
  const query = rawQuery.trim();
  const lower = query.toLowerCase();
  const { origin, destination } = detectLocationsInQuery(lower);
  const process = detectProcess(lower);
  const material = detectMaterial(lower);
  const repairCat = detectRepairCategory(lower);

  const weightMatch = lower.match(/(\d+(?:\.\d+)?)\s*(tonnes?|tons?|mt|kg)\b/);
  let detectedWeightKg: number | null = null;
  if (weightMatch) {
    const val = Number(weightMatch[1]);
    detectedWeightKg = /kg/.test(weightMatch[2]) ? val : Math.round(val * 1000);
  }

  const hpMatch = lower.match(/(\d+(?:\.\d+)?)\s*hp\b/);
  const detectedPowerHp = hpMatch ? Number(hpMatch[1]) : null;
  const detectedUrgency = /\b(urgent|emergency|2am|breakdown|line\s*down|critical|immediately|today)\b/.test(lower);

  const scores: Record<IndiqModuleId, number> = {
    partdna: 10,
    capacityx: 0,
    surplusx: 0,
    jobbridge: 0,
    servicegraph: 0,
    loadmesh: 0,
    trustmesh: 0,
  };

  if (/\b(transport|freight|truck|tempo|lorry|trailer|pickup|return\s*load|haulage|tonnes?|from\s+.+\s+to)\b/.test(lower)) {
    scores.loadmesh += 60;
  }
  if (/\b(repair|technician|service|rewinding|troubleshoot|overhaul|fault|leaking|noisy|tripping|burnt)\b/.test(lower)) {
    scores.servicegraph += 55;
  }
  if (/\b(unused|surplus|excess|dead\s*stock|overstock|liquidation|offcut|idle\s*stock)\b/.test(lower)) {
    scores.surplusx += 55;
  }
  if (/\b(job\s*work|jobwork|cnc\s*workshop|machining|laser\s*cutting|welding|bending|powder\s*coating|heat\s*treatment|grinding)\b/.test(lower)) {
    scores.jobbridge += 50;
    scores.capacityx += 35;
  }
  if (/\b(capacity|idle\s*machine|batch\s*production|foundry|injection\s*moulding|manufacturing)\b/.test(lower)) {
    scores.capacityx += 52;
    scores.jobbridge += 30;
  }
  if (/\b(trust|verify|verification|evidence|provenance|audit)\b/.test(lower)) {
    scores.trustmesh += 45;
  }
  if (
    detectedPowerHp !== null ||
    /\b(bearing|motor|pump|valve|seal|impeller|shaft|guide|sensor|gearbox|6205|22210|dn200|4we6)\b/.test(lower)
  ) {
    scores.partdna += 45;
  }

  // Disambiguate "cnc workshop in chakan with stainless steel machining capability" -> capacityx / jobbridge
  if (process && !/\b(bearing|seal|valve|motor|pump)\b/.test(lower)) {
    scores.capacityx += 25;
    scores.jobbridge += 25;
  }

  const orderedModules = (Object.entries(scores) as Array<[IndiqModuleId, number]>)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  const primaryModule = orderedModules[0];
  const secondaryModules = orderedModules
    .slice(1)
    .filter((id) => scores[id] >= 25);

  const extractedFilters: Array<{ label: string; value: string }> = [];
  if (origin) extractedFilters.push({ label: 'Location', value: `${origin.label} (${origin.district})` });
  if (destination) extractedFilters.push({ label: 'Destination', value: `${destination.label} (${destination.district})` });
  if (process) extractedFilters.push({ label: 'Process', value: process.replace(/_/g, ' ') });
  if (material) extractedFilters.push({ label: 'Material', value: INDUSTRIAL_MATERIAL_META[material].label });
  if (detectedWeightKg) extractedFilters.push({ label: 'Payload', value: `${detectedWeightKg} kg` });
  if (detectedPowerHp) extractedFilters.push({ label: 'Power', value: `${detectedPowerHp} HP` });
  if (repairCat && primaryModule === 'servicegraph') {
    extractedFilters.push({ label: 'Fault Category', value: REPAIR_CATEGORY_META[repairCat].label });
  }
  if (detectedUrgency) extractedFilters.push({ label: 'Priority', value: 'Breakdown / Urgent' });

  const routingReasonMap: Record<IndiqModuleId, string> = {
    partdna: 'Detected industrial component / rating specification query — routing to PARTDNA spare catalog & local MIDC stock.',
    capacityx: 'Detected manufacturing capability, process, or machine capacity intent — querying unified CAPACITYX & JOBBRIDGE workshop pool.',
    jobbridge: 'Detected custom job-work machining/fabrication requirement — querying unified JOBBRIDGE & CAPACITYX capability network.',
    surplusx: 'Detected unused spares, excess raw material, or dead-stock recovery query — querying SURPLUSX.',
    servicegraph: 'Detected machine breakdown or repair technician need — generating advisory triage & SERVICEGRAPH specialist match.',
    loadmesh: 'Detected freight weight or origin-destination transport corridor — matching LOADMESH fleet capacity.',
    trustmesh: 'Detected supplier verification or evidence audit query — surfacing TRUSTMESH provenance breakdown.',
  };

  return {
    rawQuery: query,
    primaryModule,
    secondaryModules,
    confidenceLabel: scores[primaryModule] >= 50 ? 'High intent match' : 'Broad industrial search',
    detectedLocation: origin,
    detectedDestination: destination,
    detectedProcess: process,
    detectedMaterial: material,
    detectedRepairCategory: repairCat,
    detectedWeightKg,
    detectedPowerHp,
    detectedUrgency,
    extractedFilters,
    routingReason: routingReasonMap[primaryModule],
  };
}

export function runUnifiedNetworkSearch(
  rawQuery: string,
  datasets?: {
    resources?: CompanyResourceProfile[];
    surplusItems?: SurplusExchangeItem[];
    logisticsListings?: LogisticsFleetListing[];
  }
): UnifiedSearchResponse {
  const detection = detectUnifiedSearchIntent(rawQuery);
  const resources = datasets?.resources ?? INITIAL_DEMO_RESOURCE_PROFILES;
  const surplus = datasets?.surplusItems ?? INITIAL_DEMO_SURPLUS_ITEMS;
  const logistics = datasets?.logisticsListings ?? INITIAL_DEMO_LOGISTICS_LISTINGS;

  const partMatchOutput = runMultiStagePartMatching({
    query: rawQuery,
    parts: INITIAL_CATALOG_PARTS,
    districtFilter: detection.detectedLocation?.district ?? 'All',
    originLat: detection.detectedLocation?.lat,
    originLng: detection.detectedLocation?.lng,
  });

  const capacityMatches = matchManufacturingCapabilities(resources, {
    moduleMode: detection.primaryModule === 'jobbridge' ? 'jobbridge' : 'both',
    processId: detection.detectedProcess ?? undefined,
    materialId: detection.detectedMaterial ?? undefined,
    district: detection.detectedLocation?.district ?? undefined,
    buyerLat: detection.detectedLocation?.lat ?? undefined,
    buyerLng: detection.detectedLocation?.lng ?? undefined,
  });

  const surplusMatches = matchSurplusItems(surplus, rawQuery, {
    district: detection.detectedLocation?.district ?? undefined,
    buyerLat: detection.detectedLocation?.lat ?? undefined,
    buyerLng: detection.detectedLocation?.lng ?? undefined,
  }).map((m) => m.item);

  const repairAdvice =
    detection.primaryModule === 'servicegraph' || detection.secondaryModules.includes('servicegraph')
      ? analyzeRepairRequestAndMatch(resources, {
          symptomText: rawQuery,
          explicitCategory: detection.detectedRepairCategory,
          district: detection.detectedLocation?.district ?? undefined,
          buyerLat: detection.detectedLocation?.lat ?? undefined,
          buyerLng: detection.detectedLocation?.lng ?? undefined,
        })
      : null;

  const logisticsMatches =
    detection.primaryModule === 'loadmesh' || detection.secondaryModules.includes('loadmesh')
      ? matchLogisticsCapacity(logistics, {
          origin: detection.detectedLocation?.district ?? undefined,
          destination: detection.detectedDestination?.district ?? undefined,
          weightKg: detection.detectedWeightKg ?? undefined,
        })
      : [];

  return {
    detection,
    partdnaCount: partMatchOutput.results.length,
    capacityMatches,
    surplusMatches,
    repairAdvice,
    logisticsMatches,
    mlBackendUsed: 'deterministic_ts',
  };
}
