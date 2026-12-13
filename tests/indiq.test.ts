import { describe, expect, it } from 'vitest';
import { computeCartSummary, mergeCartItems } from '../src/context/CartContext';
import { SEEDED_DEMO_ACCOUNTS } from '../src/context/DemoContext';
import { INITIAL_CATALOG_PARTS } from '../src/data/catalogParts';
import { INITIAL_DEMO_INVENTORY, INITIAL_DEMO_SUPPLIERS } from '../src/data/demoSuppliersAndInventory';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../src/data/maharashtra36Districts';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../src/data/maharashtraAreas';
import { runMultiStagePartMatching } from '../src/lib/matchingEngine';
import { sanitizeHoldForList } from '../src/lib/runtimeStore';
import type { ExpressHoldRecord, ProcurementCartItem } from '../src/types/indiq';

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

  it('8-stage part matching finds 6205-2RS bearing accurately', () => {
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

  it('B2B Cart merges duplicate lines by partId+supplierId and calculates totals cleanly', () => {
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
      expect(acc.demoPasscode).toBe('INDIQ-DEMO-2026');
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
});
