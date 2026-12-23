import fs from 'fs';
import path from 'path';
import {
  INITIAL_DEMO_LOGISTICS_LISTINGS,
  INITIAL_DEMO_RESOURCE_PROFILES,
  INITIAL_DEMO_SURPLUS_ITEMS,
} from './industrialTaxonomy';
import type {
  CompanyResourceProfile,
  LogisticsFleetListing,
  RepairServiceRequest,
  ServiceQuoteRecord,
  ServiceRfqRecord,
  SurplusExchangeItem,
} from '../types/network';

export interface MlInteractionEvent {
  id: string;
  eventType: 'unified_search' | 'capability_match' | 'rfq_submitted' | 'quote_submitted' | 'repair_triage';
  module: string;
  queryPreview: string;
  district?: string;
  resultCount: number;
  mlBackendUsed: 'deterministic_ts' | 'fastapi_ml';
  createdAt: string;
  isDemo: boolean;
}

export interface NetworkOpsState {
  version: number;
  updatedAt: string;
  resources: CompanyResourceProfile[];
  surplusItems: SurplusExchangeItem[];
  repairRequests: RepairServiceRequest[];
  logisticsListings: LogisticsFleetListing[];
  serviceRfqs: ServiceRfqRecord[];
  serviceQuotes: ServiceQuoteRecord[];
  mlEvents: MlInteractionEvent[];
}

const DATA_DIR = process.env.INDIQ_DATA_DIR
  ? path.resolve(process.env.INDIQ_DATA_DIR)
  : path.resolve(process.cwd(), 'data');

const NETWORK_STATE_FILE = path.join(DATA_DIR, 'indiq-network-ops.json');

export function buildEmptyProductionNetworkState(): NetworkOpsState {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    resources: [],
    surplusItems: [],
    repairRequests: [],
    logisticsListings: [],
    serviceRfqs: [],
    serviceQuotes: [],
    mlEvents: [],
  };
}

export function buildInitialDemoNetworkState(): NetworkOpsState {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    resources: INITIAL_DEMO_RESOURCE_PROFILES.map((r) => ({ ...r })),
    surplusItems: INITIAL_DEMO_SURPLUS_ITEMS.map((s) => ({ ...s })),
    repairRequests: [],
    logisticsListings: INITIAL_DEMO_LOGISTICS_LISTINGS.map((l) => ({ ...l })),
    serviceRfqs: [
      {
        id: 'srfq-demo-cap-01',
        rfqNumber: 'INDQ-MFG-2026-0101',
        module: 'manufacturing',
        buyerUid: 'demo:industrial_buyer',
        buyerName: 'Rohan Deshmukh (Demo)',
        buyerOrg: 'Chakan Precision Assemblies (Demo)',
        title: 'SS316 Dome Valve Operating Shafts (Batch 25 Nos)',
        summarySpecs: {
          process: 'CNC Turning & Grinding',
          material: 'ss316',
          envelopeMm: '410 × Ø50 mm',
          toleranceMm: '±0.015 mm',
        },
        targetDistrict: 'Pune',
        targetIndustrialArea: 'Chakan MIDC Phase II',
        quantity: 25,
        unit: 'pcs',
        urgency: 'urgent_24h',
        targetProviderIds: ['res-demo-chakan-cnc-01'],
        notes: 'Need stepped spline keyway + 0.015mm journal tolerance. Material test cert preferred.',
        status: 'submitted',
        createdAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
        updatedAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
        isDemo: true,
      },
      {
        id: 'srfq-demo-log-02',
        rfqNumber: 'INDQ-LOG-2026-0102',
        module: 'logistics',
        buyerUid: 'demo:procurement_manager',
        buyerName: 'Sneha Kulkarni (Demo)',
        buyerOrg: 'Bhosari Heavy Drives (Demo)',
        title: '2,000 kg Palletized Gearboxes · Bhosari MIDC → Ambad Nashik',
        summarySpecs: {
          origin: 'Bhosari MIDC, Pune',
          destination: 'Ambad MIDC, Nashik',
          weightKg: 2000,
          dimensionsMm: '2400 × 1200 × 1100 mm',
        },
        targetDistrict: 'Pune',
        targetIndustrialArea: 'Bhosari MIDC',
        quantity: 1,
        unit: 'trip',
        urgency: 'standard',
        targetProviderIds: ['log-demo-pune-nashik-01'],
        notes: 'Side/rear forklift loading available at Bhosari gate #2.',
        status: 'submitted',
        createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
        isDemo: true,
      },
    ],
    serviceQuotes: [],
    mlEvents: [],
  };
}

export function loadPersistentNetworkOpsState(): NetworkOpsState {
  const defaults = buildEmptyProductionNetworkState();
  try {
    if (!fs.existsSync(NETWORK_STATE_FILE)) {
      savePersistentNetworkOpsState(defaults);
      return defaults;
    }
    const raw = fs.readFileSync(NETWORK_STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<NetworkOpsState>;
    return {
      version: 1,
      updatedAt: parsed.updatedAt || defaults.updatedAt,
      resources: Array.isArray(parsed.resources) ? parsed.resources : [],
      surplusItems: Array.isArray(parsed.surplusItems) ? parsed.surplusItems : [],
      repairRequests: Array.isArray(parsed.repairRequests) ? parsed.repairRequests : [],
      logisticsListings: Array.isArray(parsed.logisticsListings) ? parsed.logisticsListings : [],
      serviceRfqs: Array.isArray(parsed.serviceRfqs) ? parsed.serviceRfqs : [],
      serviceQuotes: Array.isArray(parsed.serviceQuotes) ? parsed.serviceQuotes : [],
      mlEvents: Array.isArray(parsed.mlEvents) ? parsed.mlEvents.slice(0, 250) : [],
    };
  } catch (err) {
    console.warn('[INDIQ NetworkOpsStore] Failed loading persistent network state, using clean empty state:', err);
    return defaults;
  }
}

export function savePersistentNetworkOpsState(state: NetworkOpsState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const payload: NetworkOpsState = {
      ...state,
      version: 1,
      updatedAt: new Date().toISOString(),
      mlEvents: state.mlEvents.slice(0, 250),
    };
    const tmp = `${NETWORK_STATE_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmp, NETWORK_STATE_FILE);
  } catch (err) {
    console.error('[INDIQ NetworkOpsStore] Failed saving network state:', err);
  }
}
