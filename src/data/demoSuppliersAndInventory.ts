import type {
  AuditLogEntry,
  InventoryRecord,
  InventoryStatus,
  PartCategory,
  ProcurementOrder,
  QuotationRecord,
  RfqRecord,
  SupplierProfile,
  SurplusRequestRecord,
} from '../types/indiq';
import { INITIAL_CATALOG_PARTS } from './catalogParts';
import { DISTRICT_SUPPLIER_SEEDS } from './districtSuppliersSeed';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from './maharashtraAreas';

/**
 * ALL suppliers, participating factories, stock quantities, prices, RFQs,
 * and quotations below are SYNTHETIC DEMO DATA explicitly labeled [DEMO].
 * Geographic anchors use official MIDC / Maharashtra industrial zone coordinates.
 */
const DISTRICT_ORDER_MAP = new Map(MAHARASHTRA_DISTRICTS.map((d, idx) => [d, idx]));

const RAW_DEMO_SUPPLIERS: SupplierProfile[] = DISTRICT_SUPPLIER_SEEDS.map((s) => {
  const area = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.id === s.industrialAreaId)!;
  return {
    id: s.id,
    businessName: s.businessName,
    entityType: s.entityType,
    categoriesSupplied: s.categoriesSupplied,
    industrialAreaId: area.id,
    industrialAreaName: area.name,
    city: area.city,
    district: area.district,
    lat: Number((area.lat + s.latOffset).toFixed(4)),
    lng: Number((area.lng + s.lngOffset).toFixed(4)),
    corridorLabel: area.corridorLabel,
    address: `Plot Demo-${s.id.slice(-3).toUpperCase()}, ${area.name}, ${area.district}, Maharashtra (Synthetic Demo Address)`,
    contactEmail: `demo.${s.id}@example.invalid`,
    contactPhone: `+91-00000-000${s.id.slice(-2).replace(/[^0-9]/g, '0').padStart(2, '0')} (Demo)`,
    website: undefined,
    gstStatusLabel: 'Synthetic Demo Record (Not Live GSTIN)',
    verificationLevel: s.verificationLevel,
    provenance: 'synthetic_demo',
    dataSource: 'INDIQ Synthetic Demo Seed (Anchored to MIDC GIS Cluster)',
    lastVerifiedDate: s.lastVerifiedDate,
    sharesSurplusInventory: s.sharesSurplusInventory,
    responseTimeHours: s.responseTimeHours,
    isDemo: true,
  };
});

// Enforce canonical district order (Mumbai -> Thane -> Navi Mumbai -> ...) and strict South -> North (lat ascending) within each district
const districtRunningCounter = new Map<string, number>();

export const INITIAL_DEMO_SUPPLIERS: SupplierProfile[] = [...RAW_DEMO_SUPPLIERS]
  .sort((a, b) => {
    const da = DISTRICT_ORDER_MAP.get(a.district) ?? 999;
    const db = DISTRICT_ORDER_MAP.get(b.district) ?? 999;
    if (da !== db) return da - db;
    return a.lat - b.lat;
  })
  .map((sup) => {
    const seq = (districtRunningCounter.get(sup.district) ?? 0) + 1;
    districtRunningCounter.set(sup.district, seq);
    return {
      ...sup,
      southToNorthOrder: seq,
    };
  });

/**
 * Deterministic synthetic demo inventory across Maharashtra suppliers &
 * participating factories (explicitly flagging stale vs recent confirmation dates).
 * Guarantees every district supplier carries active catalog SKUs for realistic search & map inspection.
 */
export function buildInitialDemoInventory(): InventoryRecord[] {
  const records: InventoryRecord[] = [];
  const seenKeys = new Set<string>();
  const confirmationDates = [
    '2026-12-11T09:15:00Z',
    '2026-12-10T14:30:00Z',
    '2026-12-08T11:00:00Z',
    '2026-11-29T16:45:00Z',
    '2026-11-12T10:00:00Z', // Intentionally older (>21 days) to demonstrate freshness honesty
  ];

  const pushRecord = (
    part: (typeof INITIAL_CATALOG_PARTS)[number],
    sup: SupplierProfile,
    seedNum: number,
    slotIndex: number
  ) => {
    const key = `${part.id}::${sup.id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    const isFactorySurplus = sup.sharesSurplusInventory && (slotIndex === 1 || seedNum % 3 === 0);
    let status: InventoryStatus = 'in_stock';
    let qty = 6 + (seedNum % 48);

    if (isFactorySurplus) {
      qty = 1 + (seedNum % 8);
      status = qty <= 2 ? 'low_stock' : 'in_stock';
    } else if (seedNum > 88) {
      status = 'on_request';
      qty = 0;
    } else if (seedNum > 76) {
      status = 'low_stock';
      qty = 1 + (seedNum % 3);
    } else if (seedNum > 72) {
      status = 'availability_unknown';
      qty = 0;
    }

    const priceMultiplier = isFactorySurplus ? 0.88 : 0.96 + (slotIndex % 4) * 0.03;
    const unitPriceInr = Math.round(part.referencePriceInr * priceMultiplier);
    const leadTimeHours =
      status === 'on_request'
        ? 48 + (seedNum % 72)
        : status === 'availability_unknown'
          ? 24
          : Math.max(2, Math.round(sup.responseTimeHours * 2));

    const dateIdx =
      sup.verificationLevel === 5
        ? 0
        : sup.verificationLevel >= 4
          ? seedNum % 3
          : 3 + (slotIndex % 2);

    records.push({
      id: `inv-demo-${part.id}-${sup.id}`,
      supplierId: sup.id,
      supplierName: sup.businessName,
      supplierType: sup.entityType,
      partId: part.id,
      partSku: part.sku,
      partName: part.name,
      category: part.category,
      quantity: qty,
      unitPriceInr,
      moq: isFactorySurplus ? 1 : part.moq,
      leadTimeHours,
      status,
      isSurplus: isFactorySurplus,
      surplusCondition: isFactorySurplus
        ? seedNum % 2 === 0
          ? 'unused_sealed'
          : 'oem_overstock'
        : undefined,
      district: sup.district,
      industrialAreaName: sup.industrialAreaName,
      lastConfirmedAt: confirmationDates[dateIdx],
      provenance: 'synthetic_demo',
      isDemo: true,
    });
  };

  // Pass 1: Assign 3–4 matching suppliers per catalog part across Maharashtra districts
  INITIAL_CATALOG_PARTS.forEach((part, idx) => {
    let matchingSuppliers = INITIAL_DEMO_SUPPLIERS.filter((s) =>
      s.categoriesSupplied.includes(part.category)
    );
    if (matchingSuppliers.length < 3) {
      // Map new plant-department categories to adjacent industrial dealers, factories & repair shops
      const fallbackMap: Record<string, string[]> = {
        'Ash Handling Spares': ['Industrial Valves', 'Pumps', 'Hydraulic Components', 'Bearings'],
        'Material Handling': ['Belts & Pulleys', 'Gearboxes', 'Bearings', 'Motors'],
        'Boiler & Steam Spares': ['Industrial Valves', 'Pneumatic Components', 'Filters', 'Compressors'],
      };
      const altCats = fallbackMap[part.category] ?? ['Industrial Valves', 'Bearings', 'Pumps'];
      const extra = INITIAL_DEMO_SUPPLIERS.filter(
        (s) =>
          !matchingSuppliers.some((m) => m.id === s.id) &&
          s.categoriesSupplied.some((c) => altCats.includes(c))
      );
      matchingSuppliers = [...matchingSuppliers, ...extra];
    }
    const pickCount = Math.min(matchingSuppliers.length, idx < 45 ? 4 : 3);
    for (let k = 0; k < pickCount; k++) {
      const sup = matchingSuppliers[(idx * 3 + k * 5) % matchingSuppliers.length];
      const seedNum = (idx * 7 + k * 13) % 100;
      pushRecord(part, sup, seedNum, k);
    }
  });

  // Ensure flagship line-down pilot SKUs across all 6 Plant Departments exist in
  // Nagpur (MIHAN / Hingna / Butibori) and Pune (Bhosari / Chakan) spanning factories, dealers & repair shops
  const pilotAnchors: Array<{ partMatcher: (p: (typeof INITIAL_CATALOG_PARTS)[number]) => boolean; supplierIds: string[] }> = [
    {
      partMatcher: (p) => p.id === 'part-ahp-dome-valve-dn200',
      supplierIds: [
        'sup-demo-hingna-fac-02',
        'sup-demo-mihan-fac-01',
        'sup-demo-hingna-rep-02',
        'sup-demo-butibori-15',
        'sup-demo-chakan-fac-03',
        'sup-demo-bhosari-rep-02',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-ahp-dome-seal-dn200',
      supplierIds: [
        'sup-demo-hingna-rep-02',
        'sup-demo-mihan-fac-01',
        'sup-demo-hingna-fac-02',
        'sup-demo-butibori-rep-03',
        'sup-demo-bhosari-rep-02',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-ahp-knife-gate-dn200',
      supplierIds: [
        'sup-demo-hingna-fac-02',
        'sup-demo-butibori-15',
        'sup-demo-hingna-rep-02',
        'sup-demo-chakan-02',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-ahp-slurry-impeller-6x4',
      supplierIds: [
        'sup-demo-butibori-15',
        'sup-demo-hingna-fac-02',
        'sup-demo-mihan-rep-01',
        'sup-demo-bhosari-fac-19',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-ahp-basalt-elbow-dn150',
      supplierIds: [
        'sup-demo-butibori-15',
        'sup-demo-hingna-fac-02',
        'sup-demo-mihan-fac-01',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-vlv-gate-dn150',
      supplierIds: [
        'sup-demo-hingna-fac-02',
        'sup-demo-hingna-16',
        'sup-demo-butibori-15',
        'sup-demo-pune-01',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-vlv-butterfly-dn150',
      supplierIds: [
        'sup-demo-mihan-fac-01',
        'sup-demo-hingna-rep-02',
        'sup-demo-hingna-16',
        'sup-demo-chakan-02',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-mh-trough-idler-1200',
      supplierIds: [
        'sup-demo-butibori-15',
        'sup-demo-hingna-16',
        'sup-demo-mihan-rep-01',
        'sup-demo-chakan-fac-03',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-mh-scraper-chain-142',
      supplierIds: [
        'sup-demo-butibori-15',
        'sup-demo-hingna-fac-02',
        'sup-demo-mihan-fac-01',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-blr-pulse-valve-15',
      supplierIds: [
        'sup-demo-mihan-fac-01',
        'sup-demo-hingna-rep-02',
        'sup-demo-butibori-rep-03',
        'sup-demo-chakan-rep-03',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-blr-steam-trap-15',
      supplierIds: [
        'sup-demo-hingna-fac-02',
        'sup-demo-hingna-16',
        'sup-demo-butibori-rep-03',
        'sup-demo-bhosari-18',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-brg-6205-2rs',
      supplierIds: [
        'sup-demo-mihan-fac-01',
        'sup-demo-hingna-fac-02',
        'sup-demo-mihan-rep-01',
        'sup-demo-butibori-15',
        'sup-demo-chakan-fac-03',
        'sup-demo-bhosari-fac-19',
        'sup-demo-pune-01',
        'sup-demo-bhosari-rep-01',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-hyd-4we6d-24v',
      supplierIds: [
        'sup-demo-hingna-fac-02',
        'sup-demo-mihan-fac-01',
        'sup-demo-hingna-rep-02',
        'sup-demo-butibori-15',
        'sup-demo-chakan-02',
        'sup-demo-bhosari-fac-19',
        'sup-demo-bhosari-rep-02',
      ],
    },
    {
      partMatcher: (p) => p.sku === 'INDQ-SNS-PRX-M18-PNP',
      supplierIds: [
        'sup-demo-mihan-fac-01',
        'sup-demo-butibori-rep-03',
        'sup-demo-bhosari-18',
        'sup-demo-chakan-fac-03',
        'sup-demo-chakan-rep-03',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-blt-spb-1800',
      supplierIds: [
        'sup-demo-hingna-fac-02',
        'sup-demo-hingna-16',
        'sup-demo-mihan-rep-01',
        'sup-demo-pune-01',
        'sup-demo-bhosari-rep-01',
      ],
    },
    {
      partMatcher: (p) => p.id === 'part-hyd-pump-seal-viton',
      supplierIds: [
        'sup-demo-hingna-fac-02',
        'sup-demo-hingna-rep-02',
        'sup-demo-chakan-02',
        'sup-demo-bhosari-rep-02',
      ],
    },
  ];

  pilotAnchors.forEach(({ partMatcher, supplierIds }, aIdx) => {
    const part = INITIAL_CATALOG_PARTS.find(partMatcher);
    if (!part) return;
    supplierIds.forEach((supId, sIdx) => {
      const sup = INITIAL_DEMO_SUPPLIERS.find((s) => s.id === supId);
      if (sup) {
        pushRecord(part, sup, 12 + aIdx * 3 + sIdx * 2, sIdx === 0 ? 1 : 0);
      }
    });
  });

  // Pass 2: Guarantee every single company across all 14 districts has at least 4 listed SKUs
  INITIAL_DEMO_SUPPLIERS.forEach((sup, sIdx) => {
    const currentCount = records.filter((r) => r.supplierId === sup.id).length;
    if (currentCount >= 4) return;
    const eligibleParts = INITIAL_CATALOG_PARTS.filter((p) =>
      sup.categoriesSupplied.includes(p.category)
    );
    let added = currentCount;
    for (let p = 0; p < eligibleParts.length && added < 4; p++) {
      const part = eligibleParts[(sIdx * 2 + p) % eligibleParts.length];
      const before = seenKeys.size;
      pushRecord(part, sup, (sIdx * 11 + p * 17) % 70, p);
      if (seenKeys.size > before) added++;
    }
  });

  return records;
}

export const INITIAL_DEMO_INVENTORY: InventoryRecord[] = buildInitialDemoInventory();

export const INITIAL_DEMO_RFQS: RfqRecord[] = [
  {
    id: 'rfq-demo-1001',
    rfqNumber: 'RFQ-MH-2026-1001',
    buyerUid: 'demo-buyer',
    buyerName: 'Maintenance Lead [DEMO]',
    buyerOrg: 'Apex Stamping Works, Chakan [DEMO]',
    partId: 'part-brg-6205-2rs',
    partSku: 'INDQ-BRG-6205-2RS',
    partName: 'Deep Groove Ball Bearing 6205-2RSH',
    category: 'Bearings',
    quantity: 12,
    urgency: 'breakdown_critical',
    targetDistrict: 'Pune',
    targetIndustrialArea: 'Chakan MIDC (Phases I–V)',
    targetSupplierIds: ['sup-demo-pune-01', 'sup-demo-chakan-fac-03'],
    technicalNotes: 'Line 3 press conveyor motor shaft bearing seized. Must be 25×52×15 mm 2RS double-sealed.',
    status: 'quoted',
    createdAt: '2026-12-10T07:30:00Z',
    updatedAt: '2026-12-10T09:15:00Z',
    isDemo: true,
  },
  {
    id: 'rfq-demo-1002',
    rfqNumber: 'RFQ-MH-2026-1002',
    buyerUid: 'demo-buyer',
    buyerName: 'Plant Procurement [DEMO]',
    buyerOrg: 'Sahyadri ChemTech, Taloja [DEMO]',
    partId: 'part-hyd-pump-seal-viton',
    partSku: 'INDQ-HYD-PMPSEAL-20357',
    partName: 'High-Pressure Hydraulic Pump Shaft Oil Seal 20×35×7 mm Viton',
    category: 'Hydraulic Components',
    quantity: 6,
    urgency: 'urgent_24h',
    targetDistrict: 'Raigad',
    targetIndustrialArea: 'Taloja MIDC Industrial Area',
    targetSupplierIds: ['sup-demo-chakan-02', 'sup-demo-ambernath-10'],
    technicalNotes: 'Must be high-pressure FKM Viton lip rated >= 8 bar case pressure.',
    status: 'submitted',
    createdAt: '2026-12-11T06:00:00Z',
    updatedAt: '2026-12-11T06:00:00Z',
    isDemo: true,
  },
];

export const INITIAL_DEMO_QUOTATIONS: QuotationRecord[] = [
  {
    id: 'qt-demo-5001',
    rfqId: 'rfq-demo-1001',
    rfqNumber: 'RFQ-MH-2026-1001',
    partName: 'Deep Groove Ball Bearing 6205-2RSH',
    buyerUid: 'demo-buyer',
    supplierUid: 'demo-supplier',
    supplierId: 'sup-demo-pune-01',
    supplierName: 'Sahyadri Precision Bearings & Drives [DEMO]',
    unitPriceInr: 395,
    quantity: 12,
    totalPriceInr: 4740,
    leadTimeHours: 3,
    availabilityStatus: 'in_stock',
    validUntil: '2026-12-15',
    notes: 'Original SKF sealed cartons ready at Bhosari counter for same-day Chakan dispatch.',
    status: 'submitted',
    createdAt: '2026-12-10T08:45:00Z',
    updatedAt: '2026-12-10T08:45:00Z',
    isDemo: true,
  },
  {
    id: 'qt-demo-5002',
    rfqId: 'rfq-demo-1001',
    rfqNumber: 'RFQ-MH-2026-1001',
    partName: 'Deep Groove Ball Bearing 6205-2RSH',
    buyerUid: 'demo-buyer',
    supplierUid: 'demo-factory',
    supplierId: 'sup-demo-chakan-fac-03',
    supplierName: 'Deccan Precision Auto Components Plant #2 [DEMO Factory]',
    unitPriceInr: 365,
    quantity: 8,
    totalPriceInr: 2920,
    leadTimeHours: 2,
    availabilityStatus: 'in_stock',
    validUntil: '2026-12-13',
    notes: 'Factory surplus unused sealed stock available for immediate gate pickup in Chakan Phase II (max 8 pcs).',
    status: 'submitted',
    createdAt: '2026-12-10T09:15:00Z',
    updatedAt: '2026-12-10T09:15:00Z',
    isDemo: true,
  },
];

export const INITIAL_DEMO_ORDERS: ProcurementOrder[] = [
  {
    id: 'ord-demo-9001',
    orderNumber: 'PO-INDQ-2026-9001',
    rfqId: 'rfq-demo-1000',
    quotationId: 'qt-demo-5000',
    buyerUid: 'demo-buyer',
    buyerOrg: 'Apex Stamping Works, Chakan [DEMO]',
    supplierUid: 'demo-supplier',
    supplierName: 'Chakan FluidPower Hydraulics [DEMO]',
    partId: 'part-hyd-4we6d-24v',
    partName: 'Hydraulic Directional Solenoid Valve 4WE6 D6X/EG24N9K4',
    partSku: 'INDQ-HYD-4WE6D-24V',
    quantity: 2,
    totalPriceInr: 15400,
    deliveryDistrict: 'Pune',
    status: 'in_transit',
    expectedDeliveryDate: '2026-12-12',
    createdAt: '2026-12-11T04:20:00Z',
    updatedAt: '2026-12-11T10:15:00Z',
    isDemo: true,
  },
];

export const INITIAL_DEMO_SURPLUS_REQUESTS: SurplusRequestRecord[] = [
  {
    id: 'srq-demo-301',
    inventoryId: 'inv-demo-part-brg-6205-2rs-sup-demo-chakan-fac-03',
    partId: 'part-brg-6205-2rs',
    partName: 'Deep Groove Ball Bearing 6205-2RSH',
    partSku: 'INDQ-BRG-6205-2RS',
    requesterUid: 'demo-buyer',
    requesterOrg: 'Apex Stamping Works, Chakan [DEMO]',
    requesterDistrict: 'Pune',
    holderSupplierId: 'sup-demo-chakan-fac-03',
    holderFactoryName: 'Deccan Precision Auto Components Plant #2 [DEMO Factory]',
    requestedQty: 4,
    urgency: 'breakdown_critical',
    notes: 'Urgent line stoppage in Chakan Phase III — can send storekeeper with authorization letter within 45 mins.',
    status: 'availability_confirmed',
    createdAt: '2026-12-11T08:00:00Z',
    updatedAt: '2026-12-11T08:40:00Z',
    isDemo: true,
  },
];

export const INITIAL_DEMO_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-demo-1',
    actorUid: 'system-seed',
    actorEmail: 'platform@indiq.local',
    action: 'SEED_CATALOG',
    entityType: 'catalog',
    entityId: 'initial-110-parts',
    summary: `Loaded ${INITIAL_CATALOG_PARTS.length}-part synthetic demo industrial catalog and ${INITIAL_DEMO_SUPPLIERS.length} district-wise demo companies anchored to ${MAHARASHTRA_INDUSTRIAL_AREAS.length} Maharashtra industrial corridors across ${MAHARASHTRA_DISTRICTS.length} districts (South→North).`,
    createdAt: '2026-12-01T00:00:00Z',
    isDemo: true,
  },
  {
    id: 'aud-demo-2',
    actorUid: 'system-seed',
    actorEmail: 'verification@indiq.local',
    action: 'SUPPLIER_VERIFICATION_POLICY',
    entityType: 'supplier',
    entityId: 'sup-demo-taloja-20',
    summary: 'Maintained Level 1 (Unverified) status on unconfirmed supplier record per non-automatic badge policy.',
    createdAt: '2026-12-05T11:20:00Z',
    isDemo: true,
  },
];
