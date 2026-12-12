export type ProvenanceType =
  | 'officially_sourced'
  | 'independently_verified'
  | 'supplier_submitted'
  | 'unverified'
  | 'synthetic_demo';

export type PartCategory =
  | 'Bearings'
  | 'Motors'
  | 'Pumps'
  | 'Gearboxes'
  | 'Belts & Pulleys'
  | 'Hydraulic Components'
  | 'Pneumatic Components'
  | 'Industrial Valves'
  | 'Electrical Components'
  | 'Sensors'
  | 'Filters'
  | 'Fasteners'
  | 'Couplings'
  | 'Compressors'
  | 'Machine Accessories';

export const ALL_PART_CATEGORIES: PartCategory[] = [
  'Bearings',
  'Motors',
  'Pumps',
  'Gearboxes',
  'Belts & Pulleys',
  'Hydraulic Components',
  'Pneumatic Components',
  'Industrial Valves',
  'Electrical Components',
  'Sensors',
  'Filters',
  'Fasteners',
  'Couplings',
  'Compressors',
  'Machine Accessories',
];

export interface IndustrialArea {
  id: string;
  name: string;
  city: string;
  district: string;
  state: 'Maharashtra';
  corridorLabel?: string;
  southToNorthOrder?: number;
  lat: number;
  lng: number;
  primarySectors: string[];
  provenance: ProvenanceType;
  sourceUrl: string;
  sourceName: string;
  lastVerifiedDate: string;
}

export interface PartSpecificationMap {
  [key: string]: string | number | boolean;
}

export interface CatalogPart {
  id: string;
  name: string;
  sku: string;
  manufacturer: string;
  mpn: string;
  altMpns: string[];
  category: PartCategory;
  subType: string;
  description: string;
  dimensionsSummary: string;
  specifications: PartSpecificationMap;
  compatibilityNotes: string;
  compatiblePartIds: string[];
  referencePriceInr: number;
  moq: number;
  unit: string;
  imageKey: 'bearing' | 'motor' | 'hydraulic' | 'gearbox' | 'schematic';
  datasheetRef?: string;
  provenance: ProvenanceType;
  sourceName: string;
  lastUpdated: string;
  isDemo: boolean;
}

export type SupplierVerificationLevel = 1 | 2 | 3 | 4 | 5;

export const VERIFICATION_LEVEL_LABELS: Record<SupplierVerificationLevel, string> = {
  1: 'Level 1 · Unverified',
  2: 'Level 2 · Registered',
  3: 'Level 3 · Contact Verified',
  4: 'Level 4 · Business Verified',
  5: 'Level 5 · Stock Recently Confirmed',
};

export interface SupplierProfile {
  id: string;
  businessName: string;
  entityType: 'industrial_supplier' | 'authorized_dealer' | 'participating_factory';
  categoriesSupplied: PartCategory[];
  industrialAreaId: string;
  industrialAreaName: string;
  corridorLabel?: string;
  southToNorthOrder?: number;
  city: string;
  district: string;
  lat: number;
  lng: number;
  address: string;
  contactEmail: string;
  contactPhone: string;
  website?: string;
  gstStatusLabel: string;
  verificationLevel: SupplierVerificationLevel;
  provenance: ProvenanceType;
  dataSource: string;
  lastVerifiedDate: string;
  sharesSurplusInventory: boolean;
  responseTimeHours: number;
  isDemo: boolean;
}

export type InventoryStatus =
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'on_request'
  | 'availability_unknown';

export const INVENTORY_STATUS_LABELS: Record<InventoryStatus, string> = {
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  on_request: 'On Request',
  availability_unknown: 'Availability Unknown',
};

export interface InventoryRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierType: 'industrial_supplier' | 'authorized_dealer' | 'participating_factory';
  ownerUid?: string;
  partId: string;
  partSku: string;
  partName: string;
  category: PartCategory;
  quantity: number;
  unitPriceInr: number;
  moq: number;
  leadTimeHours: number;
  status: InventoryStatus;
  isSurplus: boolean;
  surplusCondition?: 'unused_sealed' | 'unused_open_box' | 'oem_overstock';
  district: string;
  industrialAreaName: string;
  lastConfirmedAt: string;
  provenance: ProvenanceType;
  isDemo: boolean;
}

export type CompatibilityConfidence =
  | 'exact_verified'
  | 'dimensional_match_verify_seal'
  | 'functional_alternative_review'
  | 'partial_spec_match';

export interface MatchBreakdownItem {
  attribute: string;
  requested?: string;
  actual: string;
  status: 'match' | 'difference' | 'missing';
}

export interface NearbySupplierOffer {
  inventoryId: string;
  supplierId: string;
  supplierName: string;
  supplierType: 'industrial_supplier' | 'authorized_dealer' | 'participating_factory';
  district: string;
  industrialAreaName: string;
  distanceKm: number | null;
  unitPriceInr: number;
  quantity: number;
  moq: number;
  leadTimeHours: number;
  status: InventoryStatus;
  isSurplus: boolean;
  verificationLevel: SupplierVerificationLevel;
  lastConfirmedAt: string;
  freshnessLabel: string;
  isDemo: boolean;
}

export interface PartMatchResult {
  part: CatalogPart;
  matchPercentage: number;
  matchStage: string;
  compatibilityConfidence: CompatibilityConfidence;
  matchingSpecs: MatchBreakdownItem[];
  differences: MatchBreakdownItem[];
  missingInfo: string[];
  explanation: string;
  nearbySuppliers: NearbySupplierOffer[];
}

export interface ParsedSearchIntent {
  rawQuery: string;
  normalizedQuery: string;
  detectedCategory: PartCategory | null;
  detectedMpnOrSku: string | null;
  detectedDimensionsMm: { id?: number; od?: number; width?: number } | null;
  detectedLocation: { label: string; lat: number; lng: number } | null;
  detectedUrgency: boolean;
  detectedSpecs: Record<string, string>;
  aiEnhanced: boolean;
  aiNote: string;
}

export type RfqStatus =
  | 'draft'
  | 'submitted'
  | 'viewed'
  | 'quoted'
  | 'accepted'
  | 'rejected'
  | 'fulfilled'
  | 'cancelled';

export interface RfqRecord {
  id: string;
  rfqNumber: string;
  buyerUid: string;
  buyerName: string;
  buyerOrg: string;
  partId: string;
  partSku: string;
  partName: string;
  category: PartCategory;
  quantity: number;
  urgency: 'standard' | 'urgent_24h' | 'breakdown_critical';
  targetDistrict: string;
  targetIndustrialArea: string;
  targetSupplierIds: string[];
  technicalNotes: string;
  status: RfqStatus;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface QuotationRecord {
  id: string;
  rfqId: string;
  rfqNumber: string;
  partName: string;
  buyerUid: string;
  supplierUid: string;
  supplierId: string;
  supplierName: string;
  unitPriceInr: number;
  quantity: number;
  totalPriceInr: number;
  leadTimeHours: number;
  availabilityStatus: InventoryStatus;
  validUntil: string;
  notes: string;
  status: 'submitted' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface ProcurementOrder {
  id: string;
  orderNumber: string;
  rfqId: string;
  quotationId: string;
  buyerUid: string;
  buyerOrg: string;
  supplierUid: string;
  supplierName: string;
  partId: string;
  partName: string;
  partSku: string;
  quantity: number;
  totalPriceInr: number;
  deliveryDistrict: string;
  status: 'confirmed' | 'dispatched' | 'in_transit' | 'delivered';
  expectedDeliveryDate: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface SurplusRequestRecord {
  id: string;
  inventoryId: string;
  partId: string;
  partName: string;
  partSku: string;
  requesterUid: string;
  requesterOrg: string;
  requesterDistrict: string;
  holderSupplierId: string;
  holderFactoryName: string;
  requestedQty: number;
  urgency: 'urgent_24h' | 'breakdown_critical' | 'planned';
  notes: string;
  status: 'requested' | 'availability_confirmed' | 'transfer_arranged' | 'declined';
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export type UserRole = 'buyer' | 'supplier' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  organizationName: string;
  district: string;
  industrialArea: string;
  phone: string;
  supplierId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface SupplierVerificationOverride {
  supplierId: string;
  verificationLevel: SupplierVerificationLevel;
  notes: string;
  reviewerEmail: string;
  updatedAt: string;
}

export interface ExtractedSpecProfile {
  partName: string | null;
  category: PartCategory | null;
  manufacturer: string | null;
  mpn: string | null;
  altMpns: string[];
  dimensionsMm: {
    innerDiameterMm?: number;
    outerDiameterMm?: number;
    widthMm?: number;
    lengthMm?: number;
  } | null;
  specs: Record<string, string>;
  detectedLocation: string | null;
  detectedUrgency: boolean;
  summary: string;
  warnings: string[];
  extractionMethod:
    | 'gemini-multimodal-pdf'
    | 'gemini-text'
    | 'local-pdf-deterministic'
    | 'local-text-deterministic';
  rawExcerpt: string;
  synthesizedQuery: string;
}

export type UrgentWebhookChannel =
  | 'ntfy'
  | 'callmebot_whatsapp'
  | 'textbelt_sms'
  | 'custom_webhook'
  | 'direct_links';

export interface UrgentAlertRecipient {
  supplierId: string;
  supplierName: string;
  entityType: SupplierProfile['entityType'];
  district: string;
  industrialAreaName: string;
  distanceKm: number;
  verificationLevel: SupplierVerificationLevel;
  contactPhone: string;
  hasPartInStock: boolean;
  isSurplusHolder: boolean;
  whatsappUrl: string;
  smsUrl: string;
  isDemo: boolean;
}

export interface WebhookDeliveryReceipt {
  id: string;
  channel: UrgentWebhookChannel;
  targetLabel: string;
  maskedEndpoint: string;
  status: 'delivered' | 'failed' | 'ready_for_manual_send';
  httpStatus?: number;
  latencyMs: number;
  message: string;
  timestamp: string;
  signaturePreview?: string;
}

export interface UrgentBroadcastRecord {
  id: string;
  rfqNumber: string;
  factoryName: string;
  partName: string;
  partSku: string;
  quantity: number;
  urgency: 'urgent_24h' | 'breakdown_critical';
  originAreaName: string;
  radiusKm: number;
  alertMessage: string;
  recipients: UrgentAlertRecipient[];
  receipts: WebhookDeliveryReceipt[];
  createdAt: string;
}

