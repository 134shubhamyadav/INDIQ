import { describe, expect, it } from 'vitest';
import {
  INITIAL_DEMO_LOGISTICS_LISTINGS,
  INITIAL_DEMO_RESOURCE_PROFILES,
  INITIAL_DEMO_SURPLUS_ITEMS,
} from '../src/lib/industrialTaxonomy';
import {
  analyzeRepairRequestAndMatch,
  matchLogisticsCapacity,
  matchManufacturingCapabilities,
  matchSurplusItems,
} from '../src/lib/networkMatchingEngine';
import {
  buildTrustMeshFromDirectoryCompany,
  buildTrustMeshFromResource,
} from '../src/lib/trustMeshEngine';
import {
  detectUnifiedSearchIntent,
  runUnifiedNetworkSearch,
} from '../src/lib/unifiedSearchEngine';
import { INITIAL_PUNE_VERIFIED_COMPANIES } from '../src/data/puneVerifiedCompanies';

describe('INDIQ 7-Module Industrial Intelligence Network', () => {
  it('routes natural-language industrial queries to the correct modules and filters', () => {
    const qMotor = detectUnifiedSearchIntent('5 HP motor near Bhandup');
    expect(qMotor.primaryModule).toBe('partdna');
    expect(qMotor.detectedPowerHp).toBe(5);
    expect(qMotor.detectedLocation?.district).toBe('Mumbai Suburban');

    const qCnc = detectUnifiedSearchIntent(
      'CNC workshop in Chakan with stainless steel machining capability'
    );
    expect(['capacityx', 'jobbridge']).toContain(qCnc.primaryModule);
    expect(qCnc.detectedProcess).toBe('cnc_turning');
    expect(qCnc.detectedMaterial).toBe('ss304');
    expect(qCnc.detectedLocation?.district).toBe('Pune');

    const qSurplus = detectUnifiedSearchIntent('Unused industrial bearings available in Pune');
    expect(qSurplus.primaryModule).toBe('surplusx');
    expect(qSurplus.detectedLocation?.district).toBe('Pune');

    const qRepair = detectUnifiedSearchIntent('Emergency hydraulic repair technician');
    expect(qRepair.primaryModule).toBe('servicegraph');
    expect(qRepair.detectedUrgency).toBe(true);
    expect(qRepair.detectedRepairCategory).toBe('hydraulic_press_valve');

    const qTransport = detectUnifiedSearchIntent('Transport for 2 tonnes from Bhosari to Nashik');
    expect(qTransport.primaryModule).toBe('loadmesh');
    expect(qTransport.detectedWeightKg).toBe(2000);
    expect(qTransport.detectedLocation?.district).toBe('Pune');
    expect(qTransport.detectedDestination?.district).toBe('Nashik');
  });

  it('shares a single non-duplicated capability pool across CAPACITYX and JOBBRIDGE and rejects constraint violations', () => {
    const chakanShop = INITIAL_DEMO_RESOURCE_PROFILES.find(
      (r) => r.id === 'res-demo-chakan-cnc-01'
    )!;
    expect(chakanShop.supportsCapacityX).toBe(true);
    expect(chakanShop.supportsJobBridge).toBe(true);

    // Valid SS316 turning job inside envelope & tolerance -> eligible
    const okMatch = matchManufacturingCapabilities(INITIAL_DEMO_RESOURCE_PROFILES, {
      moduleMode: 'jobbridge',
      processId: 'cnc_turning',
      materialId: 'ss316',
      requiredLengthMm: 410,
      requiredToleranceMm: 0.02,
    }).find((m) => m.provider.id === chakanShop.id);
    expect(okMatch?.eligible).toBe(true);

    // Ultra-tight tolerance ±0.002 mm (shop limit is ±0.01 mm) & oversized 4500 mm -> strictly rejected
    const invalidMatch = matchManufacturingCapabilities(INITIAL_DEMO_RESOURCE_PROFILES, {
      moduleMode: 'capacityx',
      processId: 'cnc_turning',
      materialId: 'ss316',
      requiredLengthMm: 4500,
      requiredToleranceMm: 0.002,
    }).find((m) => m.provider.id === chakanShop.id);
    expect(invalidMatch?.eligible).toBe(false);
    expect(invalidMatch?.rejectionReasons.length).toBeGreaterThanOrEqual(2);
  });

  it('matches surplus stock cleanly and emits advisory-only repair disclaimers', () => {
    const surplusHits = matchSurplusItems(INITIAL_DEMO_SURPLUS_ITEMS, '6205 bearings', {
      district: 'Pune',
    });
    expect(surplusHits.length).toBeGreaterThanOrEqual(1);
    expect(surplusHits[0].item.partNumberOrGrade).toContain('6205');

    const repairAdvice = analyzeRepairRequestAndMatch(INITIAL_DEMO_RESOURCE_PROFILES, {
      symptomText: '4WE6 hydraulic valve leaking and press pressure dropping',
      district: 'Thane',
    });
    expect(repairAdvice.detectedCategory).toBe('hydraulic_press_valve');
    expect(repairAdvice.advisoryNotice.toLowerCase()).toContain('not a confirmed');
    expect(repairAdvice.inspectionChecklist.length).toBeGreaterThan(0);
    expect(repairAdvice.matchedProviders.length).toBeGreaterThan(0);
  });

  it('rejects overloaded freight in LOADMESH and provides straight-line route disclaimers without fake GPS', () => {
    const matches = matchLogisticsCapacity(INITIAL_DEMO_LOGISTICS_LISTINGS, {
      origin: 'Bhosari',
      destination: 'Nashik',
      weightKg: 2000,
    });
    const best = matches[0];
    expect(best.eligible).toBe(true);
    expect(best.estimatedRouteDistanceKm).toBeGreaterThan(100);
    expect(best.disclaimer.toLowerCase()).toContain('live gps telemetry is not connected');

    const heavyMatches = matchLogisticsCapacity(INITIAL_DEMO_LOGISTICS_LISTINGS, {
      weightKg: 15000,
    });
    const pickup1200 = heavyMatches.find((m) => m.listing.vehicleType === 'pickup_1_2t');
    expect(pickup1200?.eligible).toBe(false);
    expect(pickup1200?.rejectionReasons[0]).toContain('exceeds');
  });

  it('enforces TRUSTMESH provenance separation and zero penalty for new unrated suppliers', () => {
    const realCompany = INITIAL_PUNE_VERIFIED_COMPANIES[0];
    const dirTrust = buildTrustMeshFromDirectoryCompany(realCompany);
    expect(dirTrust.verifiedFacts.length).toBeGreaterThan(0);
    expect(dirTrust.isNewSupplierWithoutHistory).toBe(true);
    expect(dirTrust.fairnessNotice.toLowerCase()).toContain('does not imply negative reliability');

    const resTrust = buildTrustMeshFromResource(INITIAL_DEMO_RESOURCE_PROFILES[0], 0);
    expect(resTrust.supplierDeclared.length).toBeGreaterThan(0);
    expect(resTrust.unavailableData.length).toBeGreaterThan(0);
    expect(resTrust.platformDerived[0].value.toLowerCase()).toContain('no completed transactions');

    const fullUnified = runUnifiedNetworkSearch('Transport for 2 tonnes from Bhosari to Nashik');
    expect(fullUnified.mlBackendUsed).toBe('deterministic_ts');
    expect(fullUnified.logisticsMatches.some((l) => l.eligible)).toBe(true);
  });
});
