import type { ProvenanceType } from './indiq';

export type IndiqModuleId =
  | 'partdna'
  | 'capacityx'
  | 'surplusx'
  | 'jobbridge'
  | 'servicegraph'
  | 'loadmesh'
  | 'trustmesh';

export const INDIQ_MODULE_META: Record<
  IndiqModuleId,
  {
    id: IndiqModuleId;
    code: string;
    title: string;
    shortTagline: string;
    description: string;
  }
> = {
  partdna: {
    id: 'partdna',
    code: 'PARTDNA',
    title: 'Intelligent Industrial Part Discovery',
    shortTagline: 'Identify components, inspect tolerances, and verify compatible spares',
    description:
      'Search by part number, spec notes, or PDF/photo extraction with hard-constraint compatibility validation and live MIDC proximity.',
  },
  capacityx: {
    id: 'capacityx',
    code: 'CAPACITYX',
    title: 'Manufacturing Capacity Network',
    shortTagline: 'Discover idle machine hours, tolerances & batch production capability',
    description:
      'Connects industrial buyers with factory machining centers, foundries, and presses based on verified envelopes, tolerances, and materials.',
  },
  surplusx: {
    id: 'surplusx',
    code: 'SURPLUSX',
    title: 'Industrial Surplus Exchange',
    shortTagline: 'Recover unused spares, excess raw materials & sealed dead stock',
    description:
      'Turn idle MRO spares, excess steel/alloy stock, and slow-moving factory inventory into fast local cluster recovery.',
  },
  jobbridge: {
    id: 'jobbridge',
    code: 'JOBBRIDGE',
    title: 'Industrial Job Work Network',
    shortTagline: 'CNC, laser cutting, welding, moulding & surface treatment job shops',
    description:
      'Shares the unified capability graph with CAPACITYX for custom job-work fabrication, finishing, and single/batch machining.',
  },
  servicegraph: {
    id: 'servicegraph',
    code: 'SERVICEGRAPH',
    title: 'Industrial Repair & Field Service Network',
    shortTagline: 'Symptom-guided fault triage (advisory) & specialist workshop dispatch',
    description:
      'Matches machine breakdowns by OEM model, fault category, and MIDC distance to hydraulic, motor, spindle, and valve repair shops.',
  },
  loadmesh: {
    id: 'loadmesh',
    code: 'LOADMESH',
    title: 'Industrial Logistics & Return-Load Network',
    shortTagline: 'Match industrial freight & spare truck space across MIDC corridors',
    description:
      'Matches payload dimensions, tonnage, and route corridors between manufacturing hubs with structured freight RFQs and quotes.',
  },
  trustmesh: {
    id: 'trustmesh',
    code: 'TRUSTMESH',
    title: 'Evidence-Backed Supplier Intelligence',
    shortTagline: 'Separates verified facts, self-declared specs & missing records honestly',
    description:
      'Audit trail distinguishing verified company documents, supplier-declared capabilities, platform metrics, estimates, and unavailable data.',
  },
};

export type ManufacturingProcessId =
  | 'cnc_turning'
  | 'cnc_milling_vmc'
  | 'laser_cutting'
  | 'plasma_cutting'
  | 'mig_tig_welding'
  | 'sheet_metal_bending'
  | 'heavy_fabrication'
  | 'injection_moulding'
  | 'powder_coating'
  | 'heat_treatment'
  | 'surface_grinding'
  | 'cylindrical_grinding'
  | 'sand_investment_casting';

export type IndustrialMaterialId =
  | 'mild_steel_is2062'
  | 'ss304'
  | 'ss316'
  | 'en19_en24_alloy'
  | 'aluminium_6061_7075'
  | 'cast_iron_fg260'
  | 'high_chrome_cr27'
  | 'brass_bronze_pb2'
  | 'ptfe_nylon_uhmw'
  | 'epdm_viton_elastomer';

export type RepairCategoryId =
  | 'cnc_spindle_drive'
  | 'hydraulic_press_valve'
  | 'motor_rewinding_balancing'
  | 'gearbox_overhaul'
  | 'pump_seal_reconditioning'
  | 'plc_vfd_automation'
  | 'ash_valve_rebuilding';

export type VehicleTypeId =
  | 'pickup_1_2t'
  | 'lcv_3_5t_closed'
  | 'eicher_7t_open'
  | 'truck_10t_flatbed'
  | 'container_16t_20ft'
  | 'trailer_25t_hydraulic';

export interface MachineCapabilitySpec {
  id: string;
  machineName: string;
  processId: ManufacturingProcessId;
  maxLengthMm: number;
  maxWidthMm: number;
  maxHeightMm: number;
  minToleranceMm: number; // smaller is tighter precision, e.g., 0.01 mm
  supportedMaterials: IndustrialMaterialId[];
  notes?: string;
}

/**
 * Shared Company Resource Profile powering BOTH CAPACITYX and JOBBRIDGE
 * (plus Repair & Logistics capabilities when applicable) so provider entities
 * are never duplicated across modules.
 */
export interface CompanyResourceProfile {
  id: string;
  linkedOrgId?: string;
  linkedCompanyId?: string; // bridges directly to verified 36-district IndustrialCompanyRecord
  linkedSupplierId?: string; // bridges directly to SupplierProfile
  ownerUid?: string;
  companyName: string;
  district: string;
  industrialArea: string;
  lat: number;
  lng: number;
  gstVerified: boolean;
  gstNumberMasked?: string;
  certifications: string[];
  /** Shared across CAPACITYX (batch manufacturing) and JOBBRIDGE (job-work execution) */
  supportsCapacityX: boolean;
  supportsJobBridge: boolean;
  processes: ManufacturingProcessId[];
  materials: IndustrialMaterialId[];
  machines: MachineCapabilitySpec[];
  tightestToleranceMm: number;
  maxEnvelopeMm: { length: number; width: number; height: number };
  minBatchQty: number;
  maxBatchQty: number;
  weeklyAvailableMachineHours: number | null; // null if not reported
  typicalLeadTimeDays: number | null;
  /** Repair capability (used by SERVICEGRAPH when supported) */
  supportsServiceGraph: boolean;
  repairCategories: RepairCategoryId[];
  responseSlaHours: number | null;
  onSiteFieldVisit: boolean;
  /** Provenance & Truthfulness */
  provenance: ProvenanceType;
  sourceName: string;
  lastUpdatedAt: string;
  isDemo: boolean;
}

export interface SurplusExchangeItem {
  id: string;
  ownerUid?: string;
  sellerCompanyId?: string;
  sellerName: string;
  district: string;
  industrialArea: string;
  lat: number;
  lng: number;
  itemKind: 'unused_spare' | 'excess_raw_material' | 'dead_stock_batch' | 'factory_accessory';
  title: string;
  partNumberOrGrade: string;
  materialOrSpec: string;
  dimensionsSummary: string;
  condition: 'unused_sealed' | 'unused_open_box' | 'oem_overstock' | 'reusable_surplus';
  quantityAvailable: number;
  unit: string;
  askingPriceInr: number;
  originalReferencePriceInr: number | null;
  negotiable: boolean;
  pickupTerms: string;
  linkedPartId?: string;
  status: 'available' | 'reserved' | 'transferred';
  provenance: ProvenanceType;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RepairServiceRequest {
  id: string;
  requesterUid: string;
  requesterName: string;
  requesterOrg: string;
  district: string;
  industrialArea: string;
  machineManufacturer: string;
  machineModel: string;
  symptomNotes: string;
  detectedCategory: RepairCategoryId;
  urgency: 'standard' | 'urgent_24h' | 'breakdown_critical';
  advisorySummary: string;
  advisoryDisclaimer: string;
  suggestedChecklist: string[];
  targetProviderIds: string[];
  status: 'submitted' | 'dispatched' | 'quoted' | 'completed';
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LogisticsFleetListing {
  id: string;
  ownerUid?: string;
  providerCompanyId?: string;
  providerName: string;
  baseDistrict: string;
  baseIndustrialArea: string;
  originCorridor: string;
  destinationCorridor: string;
  vehicleType: VehicleTypeId;
  maxPayloadKg: number;
  cargoBedLengthMm: number;
  cargoBedWidthMm: number;
  cargoBedHeightMm: number;
  isReturnLoadAvailable: boolean;
  spareCapacityPercent: number | null;
  availableFromDate: string;
  rateBasisNote: string;
  provenance: ProvenanceType;
  isDemo: boolean;
  updatedAt: string;
}

export type ServiceRfqModule =
  | 'part'
  | 'manufacturing'
  | 'surplus'
  | 'job_work'
  | 'repair'
  | 'logistics';

export type ServiceRfqStatus =
  | 'submitted'
  | 'quoted'
  | 'accepted'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface ServiceRfqRecord {
  id: string;
  rfqNumber: string;
  module: ServiceRfqModule;
  buyerUid: string;
  buyerName: string;
  buyerOrg: string;
  title: string;
  summarySpecs: Record<string, string | number | boolean>;
  targetDistrict: string;
  targetIndustrialArea: string;
  quantity: number;
  unit: string;
  urgency: 'standard' | 'urgent_24h' | 'breakdown_critical';
  targetProviderIds: string[];
  notes: string;
  status: ServiceRfqStatus;
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

export interface ServiceQuoteRecord {
  id: string;
  rfqId: string;
  rfqNumber: string;
  module: ServiceRfqModule;
  providerUid: string;
  providerId: string;
  providerName: string;
  quotedPriceInr: number;
  leadTimeDescription: string;
  technicalNotes: string;
  status: 'submitted' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

export type TrustMeshFactBucket =
  | 'verified_fact'
  | 'supplier_declared'
  | 'platform_derived'
  | 'ai_estimate'
  | 'unavailable';

export interface TrustMeshEvidenceField {
  key: string;
  label: string;
  value: string;
  bucket: TrustMeshFactBucket;
  sourceNote: string;
  observedAt?: string | null;
}

export interface TrustMeshProfile {
  entityId: string;
  entityName: string;
  entityType: string;
  district: string;
  industrialArea: string;
  isDemo: boolean;
  isNewSupplierWithoutHistory: boolean;
  fairnessNotice: string;
  verifiedFacts: TrustMeshEvidenceField[];
  supplierDeclared: TrustMeshEvidenceField[];
  platformDerived: TrustMeshEvidenceField[];
  aiEstimates: TrustMeshEvidenceField[];
  unavailableData: TrustMeshEvidenceField[];
}

export interface CapabilityMatchResult {
  provider: CompanyResourceProfile;
  eligible: boolean;
  score: number;
  distanceKm: number | null;
  matchedProcesses: string[];
  matchedMaterials: string[];
  rejectionReasons: string[];
  warnings: string[];
  explanation: string;
}

export interface RepairAdvisorResult {
  advisoryNotice: string;
  detectedCategory: RepairCategoryId;
  categoryLabel: string;
  possibleFaultAreas: string[];
  inspectionChecklist: string[];
  matchedProviders: Array<{
    provider: CompanyResourceProfile;
    distanceKm: number | null;
    score: number;
    reasons: string[];
  }>;
}

export interface LogisticsMatchResult {
  listing: LogisticsFleetListing;
  eligible: boolean;
  score: number;
  estimatedRouteDistanceKm: number | null;
  rejectionReasons: string[];
  reasons: string[];
  disclaimer: string;
}

export interface UnifiedSearchDetection {
  rawQuery: string;
  primaryModule: IndiqModuleId;
  secondaryModules: IndiqModuleId[];
  confidenceLabel: string;
  detectedLocation: {
    label: string;
    district: string;
    lat: number;
    lng: number;
  } | null;
  detectedDestination: {
    label: string;
    district: string;
    lat: number;
    lng: number;
  } | null;
  detectedProcess?: ManufacturingProcessId | null;
  detectedMaterial?: IndustrialMaterialId | null;
  detectedRepairCategory?: RepairCategoryId | null;
  detectedWeightKg?: number | null;
  detectedPowerHp?: number | null;
  detectedUrgency: boolean;
  extractedFilters: Array<{ label: string; value: string }>;
  routingReason: string;
}

export interface UnifiedSearchResponse {
  detection: UnifiedSearchDetection;
  partdnaCount: number;
  capacityMatches: CapabilityMatchResult[];
  surplusMatches: SurplusExchangeItem[];
  repairAdvice: RepairAdvisorResult | null;
  logisticsMatches: LogisticsMatchResult[];
  mlBackendUsed: 'deterministic_ts' | 'fastapi_ml';
}
