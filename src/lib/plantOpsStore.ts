import { useSyncExternalStore } from 'react';
import type {
  CatalogPart,
  PartCategory,
  ProcurementOrder,
  RfqRecord,
} from '../types/indiq';

export interface PlantMachineAsset {
  id: string;
  assetCode: string;
  machineName: string;
  plantLocation: string;
  district: string;
  department: string;
  oemModel: string;
  criticality: 'Critical' | 'High' | 'Standard';
  hourlyDowntimeLossInr: number;
  partIds: string[];
  notes: string;
  createdAt: string;
}

export interface CounterOfferMessage {
  id: string;
  byRole: 'buyer' | 'supplier';
  senderName: string;
  proposedUnitPriceInr: number;
  note: string;
  createdAt: string;
}

export interface QuoteCommercialTerms {
  quotationId: string;
  stockLockHours: number;
  stockLockExpiresAt: string;
  freightTerm: 'ex_works' | 'delivered';
  creditTerm: 'advance' | 'net_15' | 'net_30';
  warrantyMonths: number;
  counterOffers: CounterOfferMessage[];
}

export type LogisticsStage =
  | 'confirmed'
  | 'packed'
  | 'dispatched'
  | 'in_transit'
  | 'gate_in'
  | 'qc_passed';

export interface GateEntryQcChecklist {
  odCheckOk: boolean;
  boreFitOk: boolean;
  sealVisualOk: boolean;
  micrometerNotes: string;
  checkedBy: string;
  checkedAt: string;
  outcome: 'passed' | 'return_claim';
}

export interface OrderOpsMeta {
  orderId: string;
  poNumber: string;
  hsnCode: string;
  isInterState: boolean;
  approvalStatus: 'auto_approved' | 'pending_plant_head' | 'approved_by_plant_head';
  approvedBy?: string;
  approvedAt?: string;
  logisticsStage: LogisticsStage;
  vehicleNo?: string;
  driverPhone?: string;
  ewayBill?: string;
  pickupPincode?: string;
  etaLabel?: string;
  qcChecklist?: GateEntryQcChecklist;
}

export interface DeadStockSurplusListing {
  id: string;
  partId: string;
  partSku: string;
  partName: string;
  category: PartCategory;
  plantName: string;
  district: string;
  midcArea: string;
  quantity: number;
  originalCostInr: number;
  liquidationPriceInr: number;
  condition: 'unused_sealed' | 'unused_open_box' | 'oem_overstock';
  deadStockReason: string;
  contactPhone: string;
  transferEtaMins: number;
  claimedByPlant?: string;
  claimedAt?: string;
  createdAt: string;
}

export interface StockFreshnessPingRecord {
  inventoryId: string;
  supplierId: string;
  partSku: string;
  pingedAt: string;
  confirmedAt?: string;
  status: 'ping_sent' | 'confirmed_live';
}

export interface VerificationEvidenceRecord {
  supplierId: string;
  supplierName: string;
  gstinRef: string;
  isoCertRef: string;
  udyamRef: string;
  evidenceStatus: 'pending_review' | 'verified' | 'flagged';
  reviewerNotes: string;
  updatedAt: string;
}

export interface PreventiveReorderAlert {
  id: string;
  partId: string;
  partSku: string;
  partName: string;
  category: PartCategory;
  incidentCount: number;
  recommendedMinStock: number;
  estimatedLeadHours: number;
  reason: string;
  severity: 'high' | 'medium';
}

export interface PlantOpsState {
  machines: PlantMachineAsset[];
  autoApproveCapInr: number;
  approverTitle: string;
  quoteTerms: Record<string, QuoteCommercialTerms>;
  orderOps: Record<string, OrderOpsMeta>;
  deadStockListings: DeadStockSurplusListing[];
  freshnessPings: Record<string, StockFreshnessPingRecord>;
  verificationEvidence: Record<string, VerificationEvidenceRecord>;
}

const STORAGE_KEY = 'indiq_plant_ops_v1';

const DEFAULT_STATE: PlantOpsState = {
  machines: [
    {
      id: 'mach-dv200-04',
      assetCode: 'AHP-DV200-U2-04',
      machineName: 'Unit-2 Ash Handling Dome Valve #4 (DN200)',
      plantLocation: 'Boiler Ash Silo Bay B · Koradi / Nashik TPS Feeder',
      district: 'Pune',
      department: 'Ash Handling & Silo Conveyance',
      oemModel: 'Clyde Bergemann / Macawber DV-200 Series',
      criticality: 'Critical',
      hourlyDowntimeLossInr: 48000,
      partIds: [
        'part-ahp-dome-seal-dn200',
        'part-ahp-operating-shaft-dv200',
        'part-ahp-guide-2in',
        'part-ahp-guide-1-5in',
        'part-vlv-body-dn200',
        'part-vlv-bonnet-dn200',
      ],
      notes: 'Inspect 2" & 1.5" bronze guides and EPDM inflatable seal during every ash lock cycle stoppage.',
      createdAt: '2026-01-12T08:00:00.000Z',
    },
    {
      id: 'mach-conv-m12',
      assetCode: 'CONV-SB-M12',
      machineName: 'Shot-Blast Conveyor Main Drive M-12',
      plantLocation: 'Line-3 Finishing Shed · Chakan MIDC Phase II',
      district: 'Pune',
      department: 'Material Handling & Conveyors',
      oemModel: 'Siemens 5.5 kW TEFC + NMRV063 + 6205-2RS',
      criticality: 'High',
      hourlyDowntimeLossInr: 22500,
      partIds: ['part-brg-6205-2rs', 'part-mtr-ie3-5.5kw', 'part-gbx-nmrv063-20'],
      notes: 'Drive-end and non-drive-end bearings require 2RS lip seals against shot-blast grit.',
      createdAt: '2026-01-18T10:30:00.000Z',
    },
    {
      id: 'mach-bfp-01',
      assetCode: 'BFP-U1-CR05',
      machineName: 'Boiler Feed Auxiliary Multistage Pump #1',
      plantLocation: 'Utility House · Tarapur MIDC Plot E-44',
      district: 'Palghar',
      department: 'Utility Pumps & Hydraulics',
      oemModel: 'Grundfos CR5-10 / Audco DN150 Isolation',
      criticality: 'Critical',
      hourlyDowntimeLossInr: 35000,
      partIds: ['part-pmp-centrifugal-cr5', 'part-vlv-gate-dn150', 'part-hyd-4we6'],
      notes: 'Keep 1 spare mechanical cartridge seal and CETOP-3 24V coil ready in utility crib.',
      createdAt: '2026-02-02T09:15:00.000Z',
    },
  ],
  autoApproveCapInr: 25000,
  approverTitle: 'Plant Head / Purchase Manager',
  quoteTerms: {},
  orderOps: {},
  deadStockListings: [
    {
      id: 'ds-chakan-dv200-seal',
      partId: 'part-ahp-dome-seal-dn200',
      partSku: 'INDQ-AHP-DV200-EPDM',
      partName: 'DN200 Ash Handling Dome Valve Inflatable Seal (EPDM 180°C)',
      category: 'Ash Handling Spares',
      plantName: 'Sahyadri Forgings & Captive Power Unit-II',
      district: 'Pune',
      midcArea: 'Chakan MIDC Phase II',
      quantity: 3,
      originalCostInr: 12800,
      liquidationPriceInr: 8600,
      condition: 'unused_sealed',
      deadStockReason: 'Valve bank retrofitted to DN250; 3 factory-sealed OEM seals surplus.',
      contactPhone: '+91 20 2789 4410',
      transferEtaMins: 35,
      createdAt: '2026-02-15T11:00:00.000Z',
    },
    {
      id: 'ds-taloja-6205',
      partId: 'part-brg-6205-2rs',
      partSku: 'INDQ-BRG-6205-2RS',
      partName: 'SKF 6205-2RSH Deep Groove Ball Bearing (25×52×15 mm)',
      category: 'Bearings',
      plantName: 'Konkan Petrochem Process Plant B',
      district: 'Raigad',
      midcArea: 'Taloja MIDC',
      quantity: 14,
      originalCostInr: 420,
      liquidationPriceInr: 295,
      condition: 'oem_overstock',
      deadStockReason: 'Annual shutdown excess inventory — unopened OEM cartons.',
      contactPhone: '+91 22 2741 8820',
      transferEtaMins: 40,
      createdAt: '2026-02-18T14:20:00.000Z',
    },
    {
      id: 'ds-pcmc-guide2',
      partId: 'part-ahp-guide-2in',
      partSku: 'INDQ-AHP-GUIDE-2IN',
      partName: '2" (50 mm) Dome Valve Upper Bronze Guide Bush (PB1)',
      category: 'Ash Handling Spares',
      plantName: 'Indrayani Thermal Auxiliaries Pvt. Ltd.',
      district: 'Pune',
      midcArea: 'Bhosari MIDC (PCMC)',
      quantity: 4,
      originalCostInr: 3650,
      liquidationPriceInr: 2450,
      condition: 'unused_sealed',
      deadStockReason: 'Line-B decommissioned; genuine phosphor-bronze guides verified by micrometer.',
      contactPhone: '+91 20 2712 6501',
      transferEtaMins: 30,
      createdAt: '2026-02-20T09:10:00.000Z',
    },
  ],
  freshnessPings: {},
  verificationEvidence: {
    'sup-001': {
      supplierId: 'sup-001',
      supplierName: 'Deccan Precision Bearings & Seals',
      gstinRef: '27AAACD4821M1Z5',
      isoCertRef: 'ISO 9001:2015 · Cert #IN-MH-90412',
      udyamRef: 'UDYAM-MH-26-0048192',
      evidenceStatus: 'verified',
      reviewerNotes: 'GSTIN active, Bhosari MIDC shop-floor inspection passed.',
      updatedAt: '2026-02-10T10:00:00.000Z',
    },
    'sup-002': {
      supplierId: 'sup-002',
      supplierName: 'Chakan Valve & Pneumatics Corp',
      gstinRef: '27AABCC7729P1Z2',
      isoCertRef: 'ISO 9001:2015 (Pending Renewal Scan)',
      udyamRef: 'UDYAM-MH-26-0112945',
      evidenceStatus: 'pending_review',
      reviewerNotes: 'Awaiting updated 2026 ISO calibration certificate before L4 promotion.',
      updatedAt: '2026-02-22T15:30:00.000Z',
    },
  },
};

function loadInitialState(): PlantOpsState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PlantOpsState>;
    return {
      machines: parsed.machines && parsed.machines.length > 0 ? parsed.machines : DEFAULT_STATE.machines,
      autoApproveCapInr:
        typeof parsed.autoApproveCapInr === 'number' && parsed.autoApproveCapInr >= 1000
          ? parsed.autoApproveCapInr
          : DEFAULT_STATE.autoApproveCapInr,
      approverTitle: parsed.approverTitle || DEFAULT_STATE.approverTitle,
      quoteTerms: parsed.quoteTerms ?? {},
      orderOps: parsed.orderOps ?? {},
      deadStockListings:
        parsed.deadStockListings && parsed.deadStockListings.length > 0
          ? parsed.deadStockListings
          : DEFAULT_STATE.deadStockListings,
      freshnessPings: parsed.freshnessPings ?? {},
      verificationEvidence: {
        ...DEFAULT_STATE.verificationEvidence,
        ...(parsed.verificationEvidence ?? {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

let currentState: PlantOpsState = loadInitialState();
const listeners = new Set<() => void>();

function commitState(next: PlantOpsState): void {
  currentState = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  listeners.forEach((fn) => fn());
}

export function usePlantOps() {
  const state = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => currentState,
    () => DEFAULT_STATE
  );

  return {
    state,
    addMachine: (machine: Omit<PlantMachineAsset, 'id' | 'createdAt'>) => {
      const created: PlantMachineAsset = {
        ...machine,
        id: `mach-${Date.now().toString(36)}`,
        createdAt: new Date().toISOString(),
      };
      commitState({ ...currentState, machines: [created, ...currentState.machines] });
      return created;
    },
    updateAutoApproveCap: (capInr: number) => {
      commitState({ ...currentState, autoApproveCapInr: Math.max(1000, Math.round(capInr)) });
    },
    upsertQuoteTerms: (quotationId: string, patch: Partial<QuoteCommercialTerms>) => {
      const prev = currentState.quoteTerms[quotationId];
      const lockHrs = patch.stockLockHours ?? prev?.stockLockHours ?? 12;
      const next: QuoteCommercialTerms = {
        quotationId,
        stockLockHours: lockHrs,
        stockLockExpiresAt:
          patch.stockLockExpiresAt ??
          prev?.stockLockExpiresAt ??
          new Date(Date.now() + lockHrs * 3600_000).toISOString(),
        freightTerm: patch.freightTerm ?? prev?.freightTerm ?? 'ex_works',
        creditTerm: patch.creditTerm ?? prev?.creditTerm ?? 'advance',
        warrantyMonths: patch.warrantyMonths ?? prev?.warrantyMonths ?? 6,
        counterOffers: patch.counterOffers ?? prev?.counterOffers ?? [],
      };
      commitState({
        ...currentState,
        quoteTerms: { ...currentState.quoteTerms, [quotationId]: next },
      });
    },
    addCounterOffer: (
      quotationId: string,
      msg: Omit<CounterOfferMessage, 'id' | 'createdAt'>
    ) => {
      const prev = currentState.quoteTerms[quotationId] ?? {
        quotationId,
        stockLockHours: 12,
        stockLockExpiresAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
        freightTerm: 'ex_works' as const,
        creditTerm: 'advance' as const,
        warrantyMonths: 6,
        counterOffers: [],
      };
      const entry: CounterOfferMessage = {
        ...msg,
        id: `co-${Date.now().toString(36)}`,
        createdAt: new Date().toISOString(),
      };
      commitState({
        ...currentState,
        quoteTerms: {
          ...currentState.quoteTerms,
          [quotationId]: { ...prev, counterOffers: [...prev.counterOffers, entry] },
        },
      });
    },
    upsertOrderOps: (orderId: string, patch: Partial<OrderOpsMeta>, fallbackCategory?: string, totalInr = 0) => {
      const prev = currentState.orderOps[orderId];
      const autoApproved = totalInr <= currentState.autoApproveCapInr;
      const next: OrderOpsMeta = {
        orderId,
        poNumber: patch.poNumber ?? prev?.poNumber ?? `PO-INDQ-${orderId.slice(-6).toUpperCase()}`,
        hsnCode: patch.hsnCode ?? prev?.hsnCode ?? getHsnForCategory(fallbackCategory),
        isInterState: patch.isInterState ?? prev?.isInterState ?? false,
        approvalStatus:
          patch.approvalStatus ??
          prev?.approvalStatus ??
          (autoApproved ? 'auto_approved' : 'pending_plant_head'),
        approvedBy: patch.approvedBy ?? prev?.approvedBy,
        approvedAt: patch.approvedAt ?? prev?.approvedAt,
        logisticsStage: patch.logisticsStage ?? prev?.logisticsStage ?? 'confirmed',
        vehicleNo: patch.vehicleNo ?? prev?.vehicleNo,
        driverPhone: patch.driverPhone ?? prev?.driverPhone,
        ewayBill: patch.ewayBill ?? prev?.ewayBill,
        pickupPincode: patch.pickupPincode ?? prev?.pickupPincode,
        etaLabel: patch.etaLabel ?? prev?.etaLabel,
        qcChecklist: patch.qcChecklist ?? prev?.qcChecklist,
      };
      commitState({
        ...currentState,
        orderOps: { ...currentState.orderOps, [orderId]: next },
      });
    },
    addDeadStockListing: (listing: Omit<DeadStockSurplusListing, 'id' | 'createdAt'>) => {
      const created: DeadStockSurplusListing = {
        ...listing,
        id: `ds-${Date.now().toString(36)}`,
        createdAt: new Date().toISOString(),
      };
      commitState({
        ...currentState,
        deadStockListings: [created, ...currentState.deadStockListings],
      });
      return created;
    },
    claimDeadStockTransfer: (listingId: string, claimingPlant: string) => {
      commitState({
        ...currentState,
        deadStockListings: currentState.deadStockListings.map((d) =>
          d.id === listingId
            ? { ...d, claimedByPlant: claimingPlant, claimedAt: new Date().toISOString() }
            : d
        ),
      });
    },
    sendFreshnessPing: (inventoryId: string, supplierId: string, partSku: string) => {
      commitState({
        ...currentState,
        freshnessPings: {
          ...currentState.freshnessPings,
          [inventoryId]: {
            inventoryId,
            supplierId,
            partSku,
            pingedAt: new Date().toISOString(),
            status: 'ping_sent',
          },
        },
      });
    },
    confirmFreshnessPing: (inventoryId: string, supplierId: string, partSku: string) => {
      const now = new Date().toISOString();
      commitState({
        ...currentState,
        freshnessPings: {
          ...currentState.freshnessPings,
          [inventoryId]: {
            inventoryId,
            supplierId,
            partSku,
            pingedAt: currentState.freshnessPings[inventoryId]?.pingedAt ?? now,
            confirmedAt: now,
            status: 'confirmed_live',
          },
        },
      });
    },
    upsertVerificationEvidence: (record: VerificationEvidenceRecord) => {
      commitState({
        ...currentState,
        verificationEvidence: {
          ...currentState.verificationEvidence,
          [record.supplierId]: { ...record, updatedAt: new Date().toISOString() },
        },
      });
    },
  };
}

export function getHsnForCategory(category?: string): string {
  switch (category) {
    case 'Bearings':
      return '84821090';
    case 'Ash Handling Spares':
    case 'Industrial Valves':
    case 'Hydraulic Components':
    case 'Pneumatic Components':
      return '84818090';
    case 'Motors':
      return '85015220';
    case 'Pumps':
      return '84137099';
    case 'Gearboxes':
      return '84834000';
    case 'Electrical Components':
      return '85369090';
    case 'Sensors':
      return '90318000';
    case 'Fasteners':
      return '73181500';
    default:
      return '84879000';
  }
}

export interface GstBreakdown {
  taxableValueInr: number;
  hsnCode: string;
  gstRatePct: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  totalTaxInr: number;
  grandTotalInr: number;
}

export function calculateGstBreakdown(
  taxableValueInr: number,
  isInterState = false,
  category?: string
): GstBreakdown {
  const gstRatePct = 18;
  const hsnCode = getHsnForCategory(category);
  const totalTaxInr = Math.round(taxableValueInr * (gstRatePct / 100));
  const cgstInr = isInterState ? 0 : Math.floor(totalTaxInr / 2);
  const sgstInr = isInterState ? 0 : totalTaxInr - cgstInr;
  const igstInr = isInterState ? totalTaxInr : 0;
  return {
    taxableValueInr,
    hsnCode,
    gstRatePct,
    cgstInr,
    sgstInr,
    igstInr,
    totalTaxInr,
    grandTotalInr: taxableValueInr + totalTaxInr,
  };
}

export function buildPurchaseOrderHtml(params: {
  order: ProcurementOrder;
  ops?: OrderOpsMeta;
  buyerOrgName: string;
  category?: string;
}): string {
  const { order, ops, buyerOrgName, category } = params;
  const poNo = ops?.poNumber ?? `PO-INDQ-${order.orderNumber || order.id.slice(-6).toUpperCase()}`;
  const gst = calculateGstBreakdown(order.totalPriceInr, ops?.isInterState ?? false, category);
  const qty = order.quantity || 1;
  const unitRate = Math.round(gst.taxableValueInr / qty);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${poNo} — INDIQ Formal GST Purchase Order</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 860px; margin: 24px auto; padding: 0 18px; color: #09090b; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #09090b; padding-bottom: 12px; }
    .mono { font-family: ui-monospace, monospace; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th, td { border: 1px solid #d4d4d8; padding: 8px 10px; text-align: left; }
    th { background: #f4f4f5; }
    .right { text-align: right; }
    .box { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; font-size: 13px; }
    .card { border: 1px solid #d4d4d8; padding: 10px 12px; border-radius: 6px; }
    @media print { .noprint { display: none; } }
  </style>
</head>
<body>
  <button class="noprint" onclick="window.print()" style="float:right;padding:7px 14px;cursor:pointer;font-weight:600">Print / Save PDF</button>
  <div class="hdr">
    <div>
      <div class="mono" style="font-size:11px;color:#52525b">INDIQ · FORMAL GST PURCHASE ORDER</div>
      <h1 style="margin:4px 0;font-size:20px">${poNo}</h1>
      <div class="mono" style="font-size:12px">Issued: ${new Date(order.createdAt).toLocaleString('en-IN')}</div>
    </div>
    <div style="text-align:right;font-size:12px">
      <div><strong>Approval:</strong> ${ops?.approvalStatus === 'pending_plant_head' ? 'Pending Plant Head Sign-Off' : 'Approved (' + (ops?.approvedBy ?? 'Auto-Approve Guardrail') + ')'}</div>
      <div><strong>Order ID:</strong> <span class="mono">${order.id}</span></div>
      <div><strong>Dispatch Ref:</strong> <span class="mono">${ops?.ewayBill ?? 'Pending e-Way Bill'}</span></div>
    </div>
  </div>
  <div class="box">
    <div class="card">
      <div class="mono" style="font-size:11px;color:#52525b">BUYER / CONSIGNEE</div>
      <strong>${buyerOrgName}</strong><br />
      Maintenance Head → Purchase Manager Sign-Off
    </div>
    <div class="card">
      <div class="mono" style="font-size:11px;color:#52525b">SUPPLIER / VENDOR</div>
      <strong>${order.supplierName}</strong><br />
      Maharashtra Industrial Corridor
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Item & SKU</th>
        <th>HSN Code</th>
        <th class="right">Qty</th>
        <th class="right">Unit Rate (INR)</th>
        <th class="right">Taxable Value (INR)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>${order.partName}</strong><br /><span class="mono" style="font-size:11px">${order.partSku}</span></td>
        <td class="mono">${gst.hsnCode}</td>
        <td class="right mono">${qty}</td>
        <td class="right mono">${unitRate.toLocaleString('en-IN')}</td>
        <td class="right mono">${gst.taxableValueInr.toLocaleString('en-IN')}</td>
      </tr>
      ${
        ops?.isInterState
          ? `<tr><td colspan="4" class="right">IGST @ 18%</td><td class="right mono">${gst.igstInr.toLocaleString('en-IN')}</td></tr>`
          : `<tr><td colspan="4" class="right">CGST @ 9%</td><td class="right mono">${gst.cgstInr.toLocaleString('en-IN')}</td></tr>
             <tr><td colspan="4" class="right">SGST @ 9%</td><td class="right mono">${gst.sgstInr.toLocaleString('en-IN')}</td></tr>`
      }
      <tr>
        <th colspan="4" class="right">GRAND TOTAL (INR)</th>
        <th class="right mono">₹${gst.grandTotalInr.toLocaleString('en-IN')}</th>
      </tr>
    </tbody>
  </table>
  <p style="font-size:11px;color:#52525b;margin-top:18px">
    Subject to Gate-Entry Micrometer & Fitment QC Verification before final settlement release.
  </p>
</body>
</html>`;
}

export function buildTallySapCsv(
  orders: ProcurementOrder[],
  orderOps: Record<string, OrderOpsMeta>
): string {
  const headers = [
    'PO_Number',
    'Order_ID',
    'Date',
    'Supplier_Name',
    'Part_SKU',
    'Part_Name',
    'HSN_Code',
    'Qty',
    'Taxable_INR',
    'CGST_INR',
    'SGST_INR',
    'IGST_INR',
    'Grand_Total_INR',
    'Approval_Status',
    'Logistics_Stage',
    'eWay_Bill',
  ];
  const rows = orders.map((o) => {
    const ops = orderOps[o.id];
    const gst = calculateGstBreakdown(o.totalPriceInr, ops?.isInterState ?? false);
    const poNo = ops?.poNumber ?? `PO-INDQ-${o.orderNumber || o.id.slice(-6).toUpperCase()}`;
    return [
      poNo,
      o.id,
      o.createdAt.slice(0, 10),
      `"${o.supplierName.replace(/"/g, '""')}"`,
      o.partSku,
      `"${o.partName.replace(/"/g, '""')}"`,
      gst.hsnCode,
      o.quantity,
      gst.taxableValueInr,
      gst.cgstInr,
      gst.sgstInr,
      gst.igstInr,
      gst.grandTotalInr,
      ops?.approvalStatus ?? 'auto_approved',
      ops?.logisticsStage ?? o.status,
      ops?.ewayBill ?? '',
    ].join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export function buildTallySapJson(
  orders: ProcurementOrder[],
  orderOps: Record<string, OrderOpsMeta>
): string {
  const payload = orders.map((o) => {
    const ops = orderOps[o.id];
    const gst = calculateGstBreakdown(o.totalPriceInr, ops?.isInterState ?? false);
    return {
      erpSchema: 'TALLY_SAP_PO_V1',
      poNumber: ops?.poNumber ?? `PO-INDQ-${o.orderNumber || o.id.slice(-6).toUpperCase()}`,
      orderId: o.id,
      voucherDate: o.createdAt.slice(0, 10),
      vendorName: o.supplierName,
      lineItem: {
        sku: o.partSku,
        description: o.partName,
        hsnCode: gst.hsnCode,
        quantity: o.quantity,
        taxableAmountInr: gst.taxableValueInr,
      },
      gstTax: {
        cgstInr: gst.cgstInr,
        sgstInr: gst.sgstInr,
        igstInr: gst.igstInr,
        grandTotalInr: gst.grandTotalInr,
      },
      approvalStatus: ops?.approvalStatus ?? 'auto_approved',
      logistics: {
        stage: ops?.logisticsStage ?? o.status,
        vehicleNo: ops?.vehicleNo ?? null,
        ewayBill: ops?.ewayBill ?? null,
      },
      gateQc: ops?.qcChecklist ?? null,
    };
  });
  return JSON.stringify(payload, null, 2);
}

export function computePreventiveReorderAlerts(
  catalogParts: CatalogPart[],
  rfqs: RfqRecord[],
  orders: ProcurementOrder[]
): PreventiveReorderAlert[] {
  const counts = new Map<string, number>();
  for (const r of rfqs) {
    if (r.partSku) counts.set(r.partSku, (counts.get(r.partSku) ?? 0) + 1);
  }
  for (const o of orders) {
    if (o.partSku) counts.set(o.partSku, (counts.get(o.partSku) ?? 0) + 1);
  }

  const alerts: PreventiveReorderAlert[] = [];
  for (const [sku, freq] of counts.entries()) {
    if (freq >= 2) {
      const part = catalogParts.find((p) => p.sku === sku);
      if (part) {
        alerts.push({
          id: `prev-${part.id}`,
          partId: part.id,
          partSku: part.sku,
          partName: part.name,
          category: part.category,
          incidentCount: freq,
          recommendedMinStock: Math.max(2, freq),
          estimatedLeadHours: 12,
          reason: `Sourced ${freq}x across plant RFQs/orders — wear item trending toward repeat line-stoppage.`,
          severity: freq >= 3 ? 'high' : 'medium',
        });
      }
    }
  }

  // Always surface top critical wear items from valve internals & bearings if org history is empty
  if (alerts.length === 0) {
    const wearIds = ['part-ahp-guide-2in', 'part-ahp-guide-1-5in', 'part-ahp-dome-seal-dn200', 'part-brg-6205-2rs'];
    for (const id of wearIds) {
      const part = catalogParts.find((p) => p.id === id);
      if (part) {
        alerts.push({
          id: `prev-${part.id}`,
          partId: part.id,
          partSku: part.sku,
          partName: part.name,
          category: part.category,
          incidentCount: 2,
          recommendedMinStock: 2,
          estimatedLeadHours: 6,
          reason: 'High-wear maintenance interval (ash abrasion / bearing fatigue) — keep 2 sets in safety stock.',
          severity: id.includes('seal') || id.includes('guide-2in') ? 'high' : 'medium',
        });
      }
    }
  }

  return alerts.slice(0, 6);
}
