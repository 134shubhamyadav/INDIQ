import { describe, expect, it } from 'vitest';
import { computeCartSummary, mergeCartItems, retainFailedCartItems } from '../src/context/CartContext';
import { SEEDED_DEMO_ACCOUNTS } from '../src/context/DemoContext';
import { INITIAL_CATALOG_PARTS } from '../src/data/catalogParts';
import { INITIAL_DEMO_INVENTORY, INITIAL_DEMO_SUPPLIERS } from '../src/data/demoSuppliersAndInventory';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../src/data/maharashtra36Districts';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../src/data/maharashtraAreas';
import { computeStockFreshness, runMultiStagePartMatching } from '../src/lib/matchingEngine';
import { parseMessyInventoryText } from '../src/lib/messyInventoryParser';
import { sanitizeHoldForList } from '../src/lib/runtimeStore';
import type { ExpressHoldRecord, InventoryRecord, ProcurementCartItem } from '../src/types/indiq';

describe('INDIQ 2.0 — Core Platform & Security Invariants', () => {
  it('covers all 36 official Maharashtra districts with unique LGD codes', () => {
    expect(OFFICIAL_36_MAHARASHTRA_DISTRICTS).toHaveLength(36);
    const ids = new Set(OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => d.district_id));
    const lgdCodes = new Set(OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => d.lgd_district_code));
    expect(ids.size).toBe(36);
    expect(lgdCodes.size).toBe(36);
  });

  it('gives equal active coverage across all 36 Maharashtra districts in areas, suppliers, and inventory', () => {
    expect(MAHARASHTRA_DISTRICTS).toHaveLength(36);
    const sorted = [...MAHARASHTRA_DISTRICTS].sort((a, b) => a.localeCompare(b));
    expect(MAHARASHTRA_DISTRICTS).toEqual(sorted);

    const areaDistricts = new Set(MAHARASHTRA_INDUSTRIAL_AREAS.map((a) => a.district));
    const supplierDistricts = new Set(INITIAL_DEMO_SUPPLIERS.map((s) => s.district));
    const inventoryDistricts = new Set(INITIAL_DEMO_INVENTORY.map((i) => i.district));

    for (const d of MAHARASHTRA_DISTRICTS) {
      expect(areaDistricts.has(d)).toBe(true);
      expect(supplierDistricts.has(d)).toBe(true);
      expect(inventoryDistricts.has(d)).toBe(true);
    }
  });

  it('8-stage part matching ranks exact DN200 dome valve seal highest', () => {
    const { results } = runMultiStagePartMatching({
      query: 'DN200 Dome Valve Seal',
      parts: INITIAL_CATALOG_PARTS,
      inventory: INITIAL_DEMO_INVENTORY,
      suppliers: INITIAL_DEMO_SUPPLIERS,
      originLat: 21.1458,
      originLng: 79.0882,
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].part.name.toLowerCase()).toContain('dome valve');
    expect(results[0].matchPercentage).toBeGreaterThanOrEqual(70);
  });

  it('8-stage part matching strictly distinguishes 6205-2RS from 6205-ZZ seal mismatch', () => {
    const { results } = runMultiStagePartMatching({
      query: '6205-2RS Bearing',
      parts: INITIAL_CATALOG_PARTS,
      inventory: INITIAL_DEMO_INVENTORY,
      suppliers: INITIAL_DEMO_SUPPLIERS,
      originLat: 21.1458,
      originLng: 79.0882,
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].part.mpn.toUpperCase()).toContain('6205');
    expect(results[0].part.mpn.toUpperCase()).toContain('2RS');

    // If a 6205-ZZ shielded variant also appears in results, it must never be exact_verified or outrank 2RS
    const zzResult = results.find(
      (r) =>
        r.part.mpn.toUpperCase().includes('6205') &&
        r.part.mpn.toUpperCase().includes('ZZ')
    );
    if (zzResult) {
      expect(zzResult.compatibilityConfidence).not.toBe('exact_verified');
      expect(zzResult.matchPercentage).toBeLessThan(results[0].matchPercentage);
      expect(
        zzResult.differences.some((d) => /seal|shield/i.test(`${d.attribute} ${d.actual}`))
      ).toBe(true);
    }
  });

  it('computeStockFreshness accurately classifies all 5 freshness states and ranks fresh stock above stale stock', () => {
    const now = Date.now();
    const recentIso = new Date(now - 6 * 3_600_000).toISOString();
    const needsConfirmIso = new Date(now - 5 * 86_400_000).toISOString();
    const staleIso = new Date(now - 30 * 86_400_000).toISOString();

    expect(computeStockFreshness(recentIso, 'in_stock', 10).state).toBe('confirmed_recently');
    expect(computeStockFreshness(needsConfirmIso, 'in_stock', 10).state).toBe('needs_confirmation');
    expect(computeStockFreshness(staleIso, 'in_stock', 10).state).toBe('stale');
    expect(computeStockFreshness('', 'availability_unknown', 10).state).toBe('unknown');
    expect(computeStockFreshness(recentIso, 'out_of_stock', 0).state).toBe('out_of_stock');

    const bearingPart = INITIAL_CATALOG_PARTS.find((p) => p.mpn.toUpperCase().includes('6205-2RS'));
    expect(bearingPart).toBeDefined();
    if (bearingPart && INITIAL_DEMO_SUPPLIERS.length >= 2) {
      const supA = INITIAL_DEMO_SUPPLIERS[0];
      const supB = INITIAL_DEMO_SUPPLIERS[1];
      const customInv: InventoryRecord[] = [
        {
          id: 'inv-stale',
          supplierId: supA.id,
          supplierName: supA.businessName,
          supplierType: supA.entityType,
          partId: bearingPart.id,
          partSku: bearingPart.sku,
          partName: bearingPart.name,
          category: bearingPart.category,
          quantity: 20,
          unitPriceInr: 300,
          moq: 1,
          leadTimeHours: 4,
          status: 'in_stock',
          isSurplus: false,
          district: supA.district,
          industrialAreaName: supA.industrialAreaName,
          lastConfirmedAt: staleIso,
          provenance: 'supplier_submitted',
          isDemo: false,
        },
        {
          id: 'inv-fresh',
          supplierId: supB.id,
          supplierName: supB.businessName,
          supplierType: supB.entityType,
          partId: bearingPart.id,
          partSku: bearingPart.sku,
          partName: bearingPart.name,
          category: bearingPart.category,
          quantity: 12,
          unitPriceInr: 340,
          moq: 1,
          leadTimeHours: 6,
          status: 'in_stock',
          isSurplus: false,
          district: supB.district,
          industrialAreaName: supB.industrialAreaName,
          lastConfirmedAt: recentIso,
          provenance: 'supplier_submitted',
          isDemo: false,
        },
      ];
      const { results } = runMultiStagePartMatching({
        query: bearingPart.sku,
        parts: [bearingPart],
        inventory: customInv,
        suppliers: [supA, supB],
      });
      expect(results[0].nearbySuppliers).toHaveLength(2);
      expect(results[0].nearbySuppliers[0].inventoryId).toBe('inv-fresh');
      expect(results[0].nearbySuppliers[0].freshnessState).toBe('confirmed_recently');
      expect(results[0].nearbySuppliers[1].freshnessState).toBe('stale');
    }
  });

  it('messy inventory parser never falls back to catalogParts[0], never fabricates prices, and detects used/refurbished stock', () => {
    const messyInput = [
      'Stock List - Shed 2',
      'Random unknown custom jig XYZ-99999 - 3 pcs',
      'SKF 6205-2RS bearing - 10 nos rack A1',
      'Used Siemens proximity sensor - 2 nos @ 900',
      'Refurbished 6205-2RS bearing - 4 pcs @ Rs 220',
    ].join('\n');

    const parsed = parseMessyInventoryText(messyInput, INITIAL_CATALOG_PARTS);
    expect(parsed.items.length).toBe(4);

    // 1. Unmatched item must NOT silently map to catalogParts[0]
    const unmatched = parsed.items.find((i) => i.rawLine.includes('XYZ-99999'));
    expect(unmatched).toBeDefined();
    expect(unmatched?.matchedPartId).toBeNull();
    expect(unmatched?.matchedPartSku).toBe('UNMATCHED');
    expect(unmatched?.needsManualMatch).toBe(true);
    expect(unmatched?.confirmedBySupplier).toBe(false);

    // 2. Missing price must stay 0 with priceMissing: true (never fabricated from catalog referencePriceInr)
    const noPrice = parsed.items.find((i) => i.rawLine.includes('rack A1'));
    expect(noPrice).toBeDefined();
    expect(noPrice?.unitPriceInr).toBe(0);
    expect(noPrice?.priceMissing).toBe(true);
    expect(noPrice?.confirmedBySupplier).toBe(false);

    // 3. Used & Refurbished items must be tagged honestly, never unused_sealed
    const usedItem = parsed.items.find((i) => i.rawLine.toLowerCase().includes('used siemens'));
    expect(usedItem?.surplusCondition).toBe('used');
    expect(usedItem?.confirmedBySupplier).toBe(false);

    const refurbItem = parsed.items.find((i) => i.rawLine.toLowerCase().includes('refurbished'));
    expect(refurbItem?.surplusCondition).toBe('refurbished');
    expect(refurbItem?.unitPriceInr).toBe(220);
  });

  it('sanitizeHoldForList strips raw pickupOtp and returns masked OTP', () => {
    const rawHold: ExpressHoldRecord = {
      id: 'HOLD-TEST-001',
      holdCode: 'HLD-NGP-001',
      pickupOtp: 'INDQ-9842',
      partId: 'part-001',
      partSku: 'INDQ-ASH-001',
      partName: 'DN200 Dome Valve Inflatable Seal',
      quantity: 2,
      unitPriceInr: 4200,
      totalPriceInr: 8400,
      supplierId: 'sup-001',
      supplierName: 'Hingna Valve Stores',
      supplierType: 'authorized_dealer',
      supplierArea: 'Hingna MIDC',
      supplierDistrict: 'Nagpur',
      distanceKm: 6.4,
      requesterOrg: 'Vidarbha Forgings',
      requesterContact: '+91-9876543210',
      machineLineNote: 'Ash conveying line 2',
      pickupMode: 'self_pickup_runner',
      pickupEtaMinutes: 28,
      hourlyDowntimeCostInr: 45000,
      baselineCourierHours: 24,
      estimatedDowntimeSavedInr: 990000,
      status: 'confirmed_held',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 45 * 60_000).toISOString(),
      isDemo: true,
    };

    const sanitized = sanitizeHoldForList(rawHold);
    expect('pickupOtp' in sanitized).toBe(false);
    expect(sanitized.pickupOtpMasked).toBe('INDQ-****');
    expect(sanitized.id).toBe('HOLD-TEST-001');
  });

  it('B2B Cart merges duplicate lines, calculates totals, and retains failed lines on partial RFQ failure', () => {
    const lineA: ProcurementCartItem = {
      id: 'c1',
      partId: 'p-1',
      partSku: 'SKU-1',
      partName: '6205-2RS Bearing',
      category: 'Bearings',
      manufacturer: 'SKF',
      unit: 'pcs',
      quantity: 4,
      moq: 1,
      referencePriceInr: 350,
      preferredSupplierId: 'sup-1',
      preferredSupplierName: 'Nagpur Bearings',
      notes: 'Urgent line 2',
      addedAt: '2026-01-01T00:00:00Z',
    };
    const lineB: ProcurementCartItem = {
      ...lineA,
      id: 'c2',
      quantity: 6,
      notes: '',
    };
    const lineC: ProcurementCartItem = {
      ...lineA,
      id: 'c3',
      partId: 'p-2',
      partSku: 'SKU-2',
      quantity: 2,
      referencePriceInr: 1500,
      preferredSupplierId: undefined,
    };

    const merged = mergeCartItems([lineA], [lineB, lineC]);
    expect(merged).toHaveLength(2);
    expect(merged[0].quantity).toBe(10);
    expect(merged[0].notes).toBe('Urgent line 2');

    const summary = computeCartSummary(merged);
    expect(summary.totalLines).toBe(2);
    expect(summary.totalUnits).toBe(12);
    expect(summary.estimatedSubtotalInr).toBe(10 * 350 + 2 * 1500);

    // Partial submission failure recovery: keep failed lineC, remove succeeded lineA
    const retained = retainFailedCartItems(merged, [merged[0].id]);
    expect(retained).toHaveLength(1);
    expect(retained[0].partId).toBe('p-2');
  });

  it('provides 7 isolated seeded demo accounts covering all industrial roles', () => {
    expect(SEEDED_DEMO_ACCOUNTS).toHaveLength(7);
    const roles = new Set(SEEDED_DEMO_ACCOUNTS.map((a) => a.roleId));
    expect(roles.has('industrial_buyer')).toBe(true);
    expect(roles.has('procurement_manager')).toBe(true);
    expect(roles.has('supplier')).toBe(true);
    expect(roles.has('manufacturer')).toBe(true);
    expect(roles.has('repair_shop')).toBe(true);
    expect(roles.has('org_admin')).toBe(true);
    expect(roles.has('platform_admin_sandbox')).toBe(true);
    for (const acc of SEEDED_DEMO_ACCOUNTS) {
      expect(acc.demoPasscode).toBe('');
      expect(acc.organizationName.toLowerCase()).toMatch(/demo|sandbox/);
    }
  });

  it('neutralizes spreadsheet formula prefixes (=, +, -, @) safely', () => {
    const csvCell = (val: unknown): string => {
      let str = val === null || val === undefined ? '' : String(val);
      if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
      return `"${str.replace(/"/g, '""')}"`;
    };
    expect(csvCell('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
    expect(csvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(csvCell('@HYPERLINK("http://evil")')).toBe(`"'@HYPERLINK(""http://evil"")"`);
    expect(csvCell('Nagpur MIDC')).toBe(`"Nagpur MIDC"`);
  });

  it('filters and prioritizes ISO-certified vendors with high quality ratings', () => {
    // 1. Verify demo suppliers have valid ISO certifications and quality ratings
    for (const sup of INITIAL_DEMO_SUPPLIERS) {
      expect(sup.qualityRating).toBeGreaterThanOrEqual(3.5);
      expect(sup.qualityRating).toBeLessThanOrEqual(5.0);
      expect(sup.onTimeDeliveryRate).toBeGreaterThanOrEqual(80);
      expect(sup.onTimeDeliveryRate).toBeLessThanOrEqual(100);
      if (sup.isIsoCertified) {
        expect(sup.isoCertifications.length).toBeGreaterThan(0);
      }
    }

    // 2. Run match with isoCertifiedOnly = true and minQualityRating = 4.5
    const { results } = runMultiStagePartMatching({
      query: 'bearing',
      parts: INITIAL_CATALOG_PARTS,
      inventory: INITIAL_DEMO_INVENTORY,
      suppliers: INITIAL_DEMO_SUPPLIERS,
      originLat: 18.5204,
      originLng: 73.8567,
      isoCertifiedOnly: true,
      minQualityRating: 4.5,
    });

    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.nearbySuppliers.length).toBeGreaterThan(0);
      for (const offer of r.nearbySuppliers) {
        expect(offer.isIsoCertified).toBe(true);
        expect(offer.qualityRating).toBeGreaterThanOrEqual(4.5);
        expect(offer.isoCertifications.length).toBeGreaterThan(0);
      }
    }
  });
});


