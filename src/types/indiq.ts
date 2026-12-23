export type ProvenanceType =
  | 'officially_sourced'
  | 'independently_verified'
  | 'supplier_submitted'
  | 'unverified'
  | 'synthetic_demo';

export type PlantDepartment =
  | 'Ash Handling Plant'
  | 'Process Valves & Piping'
  | 'Rotating Equipment'
  | 'Electrical, Hydraulics & Pneumatics'
  | 'Material Handling'
  | 'Boiler, Steam & Utility';

export interface PlantDepartmentInfo {
  id: PlantDepartment;
  shortLabel: string;
  tagline: string;
  examples: string;
}

export const PLANT_DEPARTMENT_META: PlantDepartmentInfo[] = [
  {
    id: 'Ash Handling Plant',
    shortLabel: 'Ash Handling',
    tagline: 'Pneumatic & wet ash conveying, dome valves, slurry wear parts',
    examples: 'Dome valves, inflatable seals, knife gates, Cr27 impellers, basalt bends',
  },
  {
    id: 'Process Valves & Piping',
    shortLabel: 'Valves & Piping',
    tagline: 'Isolation, throttling, check valves, actuators & flange seals',
    examples: 'Gate, globe, wafer butterfly, swing NRV, actuators, flange gaskets',
  },
  {
    id: 'Rotating Equipment',
    shortLabel: 'Rotating Equip.',
    tagline: 'Bearings, motors, centrifugal & hydraulic pumps, gearboxes',
    examples: 'Deep-groove & spherical bearings, IE2/IE3 motors, worm & helical drives',
  },
  {
    id: 'Electrical, Hydraulics & Pneumatics',
    shortLabel: 'Elec / Hyd / Pneu',
    tagline: 'Control valves, cylinders, sensors, drives & switchgear',
    examples: '4WE6 solenoids, ISO cylinders, M18 sensors, contactors, VFDs',
  },
  {
    id: 'Material Handling',
    shortLabel: 'Material Handling',
    tagline: 'Conveyors, idlers, scraper chains, belts, pulleys & crushers',
    examples: 'Troughing idlers, submerged drag chains, SPB belts, crusher hammers',
  },
  {
    id: 'Boiler, Steam & Utility',
    shortLabel: 'Boiler & Utility',
    tagline: 'Baghouse dust collectors, steam lines, safety valves & air plants',
    examples: 'Pulse-jet valves, steam traps, boiler safety valves, compressor filters',
  },
];

export const ALL_PLANT_DEPARTMENTS: PlantDepartment[] = PLANT_DEPARTMENT_META.map((d) => d.id);

export type PartDiagramType =
  | 'dome_valve'
  | 'inflatable_seal'
  | 'knife_gate_valve'
  | 'slurry_impeller'
  | 'rotary_airlock'
  | 'wear_elbow'
  | 'gate_valve'
  | 'butterfly_valve'
  | 'globe_valve'
  | 'check_valve'
  | 'flange_gasket'
  | 'pulse_jet_valve'
  | 'steam_trap'
  | 'safety_relief_valve'
  | 'conveyor_idler'
  | 'scraper_chain'
  | 'ball_bearing'
  | 'roller_bearing'
  | 'pillow_block'
  | 'induction_motor'
  | 'centrifugal_pump'
  | 'worm_gearbox'
  | 'v_belt_pulley'
  | 'solenoid_valve'
  | 'pneumatic_cylinder'
  | 'proximity_sensor'
  | 'filter_element'
  | 'coupling_fastener'
  | 'operating_shaft'
  | 'valve_guide_2in'
  | 'valve_guide_1_5in'
  | 'valve_body'
  | 'valve_bonnet';

export type PartCategory =
  | 'Ash Handling Spares'
  | 'Industrial Valves'
  | 'Material Handling'
  | 'Boiler & Steam Spares'
  | 'Bearings'
  | 'Motors'
  | 'Pumps'
  | 'Gearboxes'
  | 'Belts & Pulleys'
  | 'Hydraulic Components'
  | 'Pneumatic Components'
  | 'Electrical Components'
  | 'Sensors'
  | 'Filters'
  | 'Fasteners'
  | 'Couplings'
  | 'Compressors'
  | 'Machine Accessories';

export const ALL_PART_CATEGORIES: PartCategory[] = [
  'Ash Handling Spares',
  'Industrial Valves',
  'Material Handling',
  'Boiler & Steam Spares',
  'Bearings',
  'Motors',
  'Pumps',
  'Gearboxes',
  'Belts & Pulleys',
  'Hydraulic Components',
  'Pneumatic Components',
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

export type PartImageKey =
  | 'bearing'
  | 'motor'
  | 'hydraulic'
  | 'gearbox'
  | 'ash_dome_valve'
  | 'slurry_impeller'
  | 'process_valve'
  | 'conveyor_idler'
  | 'boiler_pulse_valve'
  | 'pneumatic_sensor'
  | 'schematic';

export interface CatalogPart {
  id: string;
  name: string;
  sku: string;
  manufacturer: string;
  mpn: string;
  altMpns: string[];
  department?: PlantDepartment;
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
  imageKey: PartImageKey;
  diagramType?: PartDiagramType;
  fitmentChecklist?: string[];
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
  entityType: 'industrial_supplier' | 'authorized_dealer' | 'participating_factory' | 'repair_shop';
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
  qualityRating: number;
  ratingCount: number;
  onTimeDeliveryRate: number;
  isoCertifications: string[];
  isIsoCertified: boolean;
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
  supplierType: 'industrial_supplier' | 'authorized_dealer' | 'participating_factory' | 'repair_shop';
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
  surplusCondition?: 'unused_sealed' | 'unused_open_box' | 'oem_overstock' | 'used' | 'refurbished';
  district: string;
  industrialAreaName: string;
  lastConfirmedAt: string;
  provenance: ProvenanceType;
  isDemo: boolean;
}

export type StockFreshnessState =
  | 'confirmed_recently'
  | 'needs_confirmation'
  | 'stale'
  | 'unknown'
  | 'out_of_stock';

export type CompatibilityConfidence =
  | 'exact_verified'
  | 'dimensional_match_verify_seal'
  | 'functional_alternative_review'
  | 'partial_spec_match';

export type CompatibilityClassification =
  | 'exact_match'
  | 'exact_model_match'
  | 'compatible_dimensional_match'
  | 'functional_alternative'
  | 'partial_review_required'
  | 'incompatible';

export type SpecFieldStatus = 'explicit' | 'inferred' | 'missing' | 'conflicting';

export type SpecFieldSource =
  | 'user_input'
  | 'text_parser'
  | 'pdf_parser'
  | 'image_parser'
  | 'engineering_rule'
  | 'ai_extraction'
  | 'user_edited';

export interface SpecFieldEntry {
  field: string;
  label: string;
  value: string | null;
  status: SpecFieldStatus;
  source: SpecFieldSource;
  confidence: number;
  note?: string;
}

export interface SpecConflictItem {
  field: string;
  label: string;
  values: string[];
  reason: string;
}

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
  supplierType: 'industrial_supplier' | 'authorized_dealer' | 'participating_factory' | 'repair_shop';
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
  freshnessState?: StockFreshnessState;
  qualityRating: number;
  ratingCount: number;
  onTimeDeliveryRate: number;
  isoCertifications: string[];
  isIsoCertified: boolean;
  isDemoSimulatedMetric?: boolean;
  provenanceTier?:
    | 'verified_company'
    | 'verified_supplier'
    | 'supplier_confirmed_inventory'
    | 'unverified_directory'
    | 'synthetic_demo_supplier'
    | 'synthetic_demo_inventory'
    | 'reference_catalog';
  rankingScore?: number;
  rankingReasons?: string[];
  isDemo: boolean;
}

export interface OemEquivalenceLink {
  id: string;
  familyLabel: string;
  sourceBrand: string;
  sourceCode: string;
  targetBrand: string;
  targetCode: string;
  category: PartCategory;
  equivalenceLevel: 'exact_drop_in' | 'minor_mod_required';
  equivalenceNote: string;
}

export interface PartMatchResult {
  part: CatalogPart;
  matchPercentage: number;
  matchStage: string;
  compatibilityConfidence: CompatibilityConfidence;
  compatibilityClassification?: CompatibilityClassification;
  safeToInstall?: boolean;
  requiresHumanVerification?: boolean;
  confidenceBasis?: string;
  rejectionReasons?: string[];
  conflictingSpecs?: string[];
  textSimilarityScore?: number;
  engineeringScore?: number;
  matchingSpecs: MatchBreakdownItem[];
  differences: MatchBreakdownItem[];
  missingInfo: string[];
  explanation: string;
  nearbySuppliers: NearbySupplierOffer[];
  oemEquivalents?: OemEquivalenceLink[];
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
  auditTrail?: ProcurementAuditEvent[];
}

export interface ProcurementAuditEvent {
  at: string;
  actor: string;
  event: string;
}

export type SupplierAvailabilityConfirmation =
  | 'full_stock'
  | 'partial_stock'
  | 'source_to_order'
  | 'unavailable';

export interface QuotationRecord {
  id: string;
  rfqId: string;
  rfqNumber: string;
  partId?: string;
  partSku?: string;
  partName: string;
  buyerUid: string;
  supplierUid: string;
  supplierId: string;
  supplierName: string;
  unitPriceInr: number;
  quantity: number;
  confirmedQuantity?: number;
  totalPriceInr: number;
  leadTimeHours: number;
  availabilityStatus: InventoryStatus;
  availabilityConfirmation?: SupplierAvailabilityConfirmation;
  availabilityConfirmedAt?: string;
  validUntil: string;
  notes: string;
  status: 'submitted' | 'accepted' | 'rejected';
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
  auditTrail?: ProcurementAuditEvent[];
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
  auditTrail?: ProcurementAuditEvent[];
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
    | 'gemini-multimodal-image'
    | 'gemini-text'
    | 'local-pdf-deterministic'
    | 'local-image-deterministic'
    | 'local-text-deterministic';
  rawExcerpt: string;
  synthesizedQuery: string;
  specEntries?: SpecFieldEntry[];
  conflicts?: SpecConflictItem[];
  missingCriticalSpecs?: string[];
  extractionConfidence?: number;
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

export interface MessyInventoryDraftItem {
  id: string;
  rawLine: string;
  matchedPartId: string | null;
  matchedPartSku: string;
  matchedPartName: string;
  category: PartCategory;
  quantity: number;
  unitPriceInr: number;
  priceMissing?: boolean;
  needsManualMatch?: boolean;
  confirmedBySupplier?: boolean;
  isSurplus: boolean;
  surplusCondition: 'unused_sealed' | 'unused_open_box' | 'oem_overstock' | 'used' | 'refurbished';
  shelfLocation: string;
  confidence: number;
  warnings: string[];
}

export type ExpressHoldStatus =
  | 'requested'
  | 'confirmed_held'
  | 'runner_dispatched'
  | 'picked_up_line_restored'
  | 'cancelled';

export interface ExpressHoldRecord {
  id: string;
  holdCode: string;
  pickupOtp: string;
  partId: string;
  partSku: string;
  partName: string;
  quantity: number;
  unitPriceInr: number;
  totalPriceInr: number;
  supplierId: string;
  supplierName: string;
  supplierType: SupplierProfile['entityType'];
  supplierArea: string;
  supplierDistrict: string;
  distanceKm: number | null;
  requesterUid?: string;
  requesterOrg: string;
  requesterContact: string;
  machineLineNote: string;
  pickupMode: 'self_pickup_runner' | 'local_tempo_porter';
  pickupEtaMinutes: number;
  hourlyDowntimeCostInr: number;
  baselineCourierHours: number;
  estimatedDowntimeSavedInr: number;
  status: ExpressHoldStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
  /** Masked representation returned on list responses (raw OTP is never leaked on GET) */
  pickupOtpMasked?: string;
}

export type OrganizationType =
  | 'manufacturer'
  | 'oem'
  | 'msme_factory'
  | 'industrial_supplier'
  | 'authorized_dealer'
  | 'repair_shop'
  | 'fabricator'
  | 'logistics_warehouse';

export type OrganizationVerificationStatus =
  | 'unverified'
  | 'pending_review'
  | 'verified'
  | 'rejected';

export interface OrganizationLocation {
  label: string;
  district: string;
  industrialArea: string;
  address: string;
  pincode: string;
}

export interface OrganizationProfile {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  companyName: string;
  organizationType: OrganizationType;
  description: string;
  district: string;
  industrialArea: string;
  website: string;
  businessEmail: string;
  businessPhone: string;
  gstin?: string;
  claimedCompanyId?: string;
  locations: OrganizationLocation[];
  capabilities: string[];
  certifications: string[];
  supplierCategories: string[];
  documentationNotes: string;
  verificationStatus: OrganizationVerificationStatus;
  profileCompleteness: number;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface ProcurementCartItem {
  id: string;
  partId: string;
  partSku: string;
  partName: string;
  category: PartCategory;
  manufacturer: string;
  unit: string;
  quantity: number;
  moq: number;
  preferredSupplierId?: string;
  preferredSupplierName?: string;
  referencePriceInr: number;
  availabilityLabel?: string;
  notes: string;
  addedAt: string;
}

export type NetworkPostType =
  | 'update'
  | 'product_launch'
  | 'rfq_request'
  | 'breakdown_help'
  | 'capacity_available';

export interface NetworkComment {
  id: string;
  postId: string;
  authorUid: string;
  authorName: string;
  authorOrg: string;
  body: string;
  createdAt: string;
  isClarification?: boolean;
}

export interface NetworkPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorOrg: string;
  authorRole: UserRole;
  authorVerified: boolean;
  postType: NetworkPostType;
  district: string;
  industrialArea: string;
  industryCategory: string;
  title: string;
  body: string;
  linkedPartId?: string;
  linkedPartSku?: string;
  linkedRfqNumber?: string;
  likesCount: number;
  likedBy: string[];
  bookmarkedBy: string[];
  comments: NetworkComment[];
  reportedCount: number;
  reportReasons: string[];
  status: 'published' | 'flagged' | 'removed';
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  category: 'rfq' | 'quotation' | 'order' | 'network' | 'verification' | 'express_hold' | 'system';
  title: string;
  message: string;
  actionView?: string;
  isRead: boolean;
  createdAt: string;
}

export type DemoRoleId =
  | 'industrial_buyer'
  | 'procurement_manager'
  | 'supplier'
  | 'manufacturer'
  | 'repair_shop'
  | 'org_admin'
  | 'platform_admin_sandbox';

export interface DemoAccountProfile {
  roleId: DemoRoleId;
  username: string;
  demoPasscode: string;
  displayName: string;
  roleLabel: string;
  workspaceRole: UserRole;
  organizationName: string;
  district: string;
  industrialArea: string;
  capabilitiesSummary: string;
}




