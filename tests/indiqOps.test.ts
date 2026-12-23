import { describe, expect, it } from 'vitest';
import { INITIAL_CATALOG_PARTS } from '../src/data/catalogParts';
import { findOemCrossBrandEquivalents } from '../src/lib/matchingEngine';
import {
  buildPurchaseOrderHtml,
  buildTallySapCsv,
  buildTallySapJson,
  calculateGstBreakdown,
  computePreventiveReorderAlerts,
  getHsnForCategory,
} from '../src/lib/plantOpsStore';
import { buildQrSvgMarkup, generateQrMatrix } from '../src/lib/qrMatrix';
import { computeRfqSlaCountdown, formatCountdownDuration } from '../src/lib/rfqSla';
import { extractSpecsDeterministically, normalizeHinglishMaintenanceText } from '../src/lib/specParser';
import type { ProcurementOrder } from '../src/types/indiq';

describe('INDIQ — Shop-Floor Hinglish Parser, QR Matrix, OEM Graph & GST ERP Ops', () => {
  it('translates Hinglish shop-floor breakdown speech into structured English tolerances', () => {
    const raw =
      '200mm dome valve ka operating shaft aur 2 inch peetal guide toot gaya Kolhapur mein turant chahiye';
    const norm = normalizeHinglishMaintenanceText(raw);
    expect(norm.isHinglish).toBe(true);
    expect(norm.normalizedText.toLowerCase()).toContain('dn200');
    expect(norm.normalizedText.toLowerCase()).toContain('bronze');
    expect(norm.normalizedText.toLowerCase()).toContain('broken');

    const extracted = extractSpecsDeterministically(raw, 'text');
    expect(extracted.detectedUrgency).toBe(true);
    expect(extracted.detectedLocation).toContain('Kolhapur');
    expect(extracted.synthesizedQuery.toLowerCase()).toContain('dn200');
    expect(extracted.warnings.some((w) => w.includes('Hinglish'))).toBe(true);
  });

  it('keeps clean technical English queries unmodified by Hinglish normalization', () => {
    const raw = '6205-2RS deep groove ball bearing 25x52x15mm SKF';
    const norm = normalizeHinglishMaintenanceText(raw);
    expect(norm.isHinglish).toBe(false);
    const extracted = extractSpecsDeterministically(raw, 'text');
    expect(extracted.manufacturer).toBe('SKF');
    expect(extracted.dimensionsMm?.innerDiameterMm).toBe(25);
    expect(extracted.dimensionsMm?.outerDiameterMm).toBe(52);
    expect(extracted.dimensionsMm?.widthMm).toBe(15);
  });

  it('computes OEM Cross-Brand Equivalence links distinguishing exact drop-in vs minor mod', () => {
    const bearing = INITIAL_CATALOG_PARTS.find((p) => p.id === 'part-brg-6205-2rs');
    expect(bearing).toBeDefined();
    if (bearing) {
      const links = findOemCrossBrandEquivalents(bearing);
      expect(links.length).toBeGreaterThanOrEqual(1);
      expect(links.some((l) => l.equivalenceLevel === 'exact_drop_in')).toBe(true);
    }

    const domeShaft = INITIAL_CATALOG_PARTS.find((p) => p.id === 'part-ahp-operating-shaft-dv200');
    expect(domeShaft).toBeDefined();
    if (domeShaft) {
      const links = findOemCrossBrandEquivalents(domeShaft);
      expect(links.length).toBeGreaterThanOrEqual(1);
      expect(links.some((l) => l.equivalenceLevel === 'minor_mod_required')).toBe(true);
    }
  });

  it('generates valid square QR matrices and crisp SVG stickers with 7x7 finder patterns', () => {
    const payload = 'https://indiq.industrial/?machine=mach-dv200-04';
    const matrix = generateQrMatrix(payload);
    expect(matrix.size).toBeGreaterThanOrEqual(21);
    expect(matrix.modules.length).toBe(matrix.size);
    expect(matrix.modules[0]?.length).toBe(matrix.size);
    // Top-left 7x7 finder pattern outer corners & center must be dark
    expect(matrix.modules[0][0]).toBe(true);
    expect(matrix.modules[3][3]).toBe(true);
    expect(matrix.modules[1][1]).toBe(false);

    const svg = buildQrSvgMarkup(payload, 180);
    expect(svg).toContain('<svg');
    expect(svg).toContain('shape-rendering="crispEdges"');
  });

  it('computes GST HSN codes, CGST+SGST intra-state split, IGST inter-state split, and Tally/SAP exports', () => {
    expect(getHsnForCategory('Bearings')).toBe('84821090');
    expect(getHsnForCategory('Industrial Valves')).toBe('84818090');

    const intra = calculateGstBreakdown(10000, false, 'Bearings');
    expect(intra.hsnCode).toBe('84821090');
    expect(intra.cgstInr).toBe(900);
    expect(intra.sgstInr).toBe(900);
    expect(intra.igstInr).toBe(0);
    expect(intra.grandTotalInr).toBe(11800);

    const inter = calculateGstBreakdown(10000, true, 'Industrial Valves');
    expect(inter.hsnCode).toBe('84818090');
    expect(inter.cgstInr).toBe(0);
    expect(inter.sgstInr).toBe(0);
    expect(inter.igstInr).toBe(1800);
    expect(inter.grandTotalInr).toBe(11800);

    const sampleOrder: ProcurementOrder = {
      id: 'ord-test-01',
      orderNumber: 'ORD-INDQ-9001',
      rfqId: 'rfq-01',
      quotationId: 'q-01',
      partId: 'part-brg-6205-2rs',
      partSku: 'INDQ-BRG-6205',
      partName: '6205-2RS Deep Groove Ball Bearing',
      buyerUid: 'buyer-1',
      buyerOrg: 'Chakan Forge Works',
      supplierUid: 'sup-u1',
      supplierName: 'Deccan Precision Bearings',
      quantity: 10,
      totalPriceInr: 10000,
      deliveryDistrict: 'Pune',
      status: 'confirmed',
      expectedDeliveryDate: '2026-03-02',
      createdAt: '2026-03-01T10:00:00.000Z',
      updatedAt: '2026-03-01T10:00:00.000Z',
    };

    const html = buildPurchaseOrderHtml({
      order: sampleOrder,
      buyerOrgName: 'Chakan Forge Works',
      category: 'Bearings',
    });
    expect(html).toContain('ORD-INDQ-9001');
    expect(html).toContain('84821090');
    expect(html).toContain('CGST @ 9%');

    const csv = buildTallySapCsv([sampleOrder], {});
    expect(csv).toContain('PO_Number,Order_ID');
    expect(csv).toContain('11800');

    const json = JSON.parse(buildTallySapJson([sampleOrder], {}));
    expect(json[0].erpSchema).toBe('TALLY_SAP_PO_V1');
    expect(json[0].gstTax.grandTotalInr).toBe(11800);
  });

  it('produces preventive min-max safety-stock reorder alerts', () => {
    const alerts = computePreventiveReorderAlerts(INITIAL_CATALOG_PARTS, [], []);
    expect(alerts.length).toBeGreaterThanOrEqual(3);
    expect(alerts[0].recommendedMinStock).toBeGreaterThanOrEqual(2);
  });

  it('computes incoming RFQ SLA countdowns and expedited dispatch bonus windows accurately', () => {
    const baseMs = Date.parse('2026-12-21T10:00:00.000Z');
    const createdIso = new Date(baseMs).toISOString();

    // 10 minutes into a breakdown_critical RFQ (2h SLA, 45m +5% bonus window)
    const activeBonus = computeRfqSlaCountdown(
      { id: 'r1', urgency: 'breakdown_critical', createdAt: createdIso, status: 'submitted', isDemo: false },
      baseMs + 10 * 60_000
    );
    expect(activeBonus.formattedRemaining).toBe('01:50:00');
    expect(activeBonus.bonusActive).toBe(true);
    expect(activeBonus.bonusPct).toBe(5);
    expect(activeBonus.formattedBonusRemaining).toBe('00:35:00');

    // 95 minutes into breakdown_critical -> bonus window elapsed, final 30m critical SLA warning active
    const finalSlaWindow = computeRfqSlaCountdown(
      { id: 'r1', urgency: 'breakdown_critical', createdAt: createdIso, status: 'submitted', isDemo: false },
      baseMs + 95 * 60_000
    );
    expect(finalSlaWindow.bonusActive).toBe(false);
    expect(finalSlaWindow.isCriticalFinalWindow).toBe(true);
    expect(finalSlaWindow.isBreached).toBe(false);

    // 3 hours into breakdown_critical -> SLA breached
    const breached = computeRfqSlaCountdown(
      { id: 'r1', urgency: 'breakdown_critical', createdAt: createdIso, status: 'submitted', isDemo: false },
      baseMs + 180 * 60_000
    );
    expect(breached.isBreached).toBe(true);
    expect(breached.formattedRemaining).toBe('00:00:00');

    // Already quoted marks SLA met
    const quoted = computeRfqSlaCountdown(
      { id: 'r2', urgency: 'urgent_24h', createdAt: createdIso, status: 'quoted', isDemo: false },
      baseMs + 30 * 60_000
    );
    expect(quoted.isAlreadyQuoted).toBe(true);
    expect(quoted.bonusActive).toBe(false);

    // Utility formatting check
    expect(formatCountdownDuration(3661_000)).toBe('01:01:01');
  });
});
