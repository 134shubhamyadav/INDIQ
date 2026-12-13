// INDIQ — Maharashtra 36-District Industrial Intelligence Database Types
// Strictly adheres to Master Prompt Section 5 (A-G), Section 7 (6-Level Verification),
// Section 8 (Database Structure), and Section 10 (Resumable District Workflow).

export type ResearchPhase = 1 | 2 | 3;

export type DistrictResearchStatus =
  | 'pending'
  | 'in_progress'
  | 'paused'
  | 'completed'
  | 'needs_reverification';

export type EnterpriseSize = 'Micro' | 'Small' | 'Medium' | 'Large' | 'Unknown';

export type ManufacturingOrTrading =
  | 'Manufacturer'
  | 'Manufacturer & Service Provider'
  | 'Authorized Dealer / Distributor'
  | 'Spare Parts Trader / Stockist'
  | 'Engineering Workshop / Service'
  | 'OEM Branch / Industrial Supplier'
  | 'Unknown';

export type FacilityKind =
  | 'Factory / Manufacturing Plant'
  | 'Factory & Corporate Office'
  | 'Industrial Workshop'
  | 'Warehouse / Stockist'
  | 'Regional Sales / Engineering Office'
  | 'Corporate Office'
  | 'Unknown';

export type OperatingStatus = 'Active' | 'Inactive' | 'Unknown';

export type LocationVerificationStatus =
  | 'address_verified_geocode_pending'
  | 'address_verified_geocoded'
  | 'partial_area_only'
  | 'unverified';

export type ContactVerificationStatus =
  | 'official_website_verified'
  | 'website_only_unverified_contact'
  | 'directory_listed_unverified'
  | 'not_publicly_verified';

export type StockAvailabilityStatus =
  | 'unconfirmed'
  | 'confirmed_available'
  | 'confirmed_limited'
  | 'confirmed_unavailable';

export type DataQualityStatus =
  | 'verified_complete'
  | 'verified_partial_contact'
  | 'needs_address_review'
  | 'needs_duplicate_review'
  | 'flagged_out_of_district';

/**
 * 6-Level Verification System (Section 5G & Section 7):
 * 1: Discovered — Found in a single directory or listing
 * 2: Corroborated — Confirmed across >=2 independent sources
 * 3: Website / Public Record Verified — Confirmed via official company website or government record
 * 4: Business Verified — Contacted or verified as active industrial business
 * 5: Supplier Verified — Verified active supplier/factory onboarded on INDIQ
 * 6: Inventory Verified — Confirmed active spare-parts stock or factory surplus inventory
 */
export type IndustrialVerificationLevel = 1 | 2 | 3 | 4 | 5 | 6;

export const INDUSTRIAL_VERIFICATION_LABELS: Record<IndustrialVerificationLevel, string> = {
  1: 'Level 1 — Discovered (Single Source)',
  2: 'Level 2 — Corroborated (Multi-Source)',
  3: 'Level 3 — Official Website / Public Record Verified',
  4: 'Level 4 — Business Verified (Active Industrial)',
  5: 'Level 5 — Supplier Verified (Onboarded on INDIQ)',
  6: 'Level 6 — Inventory Verified (Live Stock Confirmed)',
};

export type EvidenceSourceType =
  | 'official_company_website'
  | 'government_portal'
  | 'midc_registry'
  | 'industry_association'
  | 'public_corporate_registry'
  | 'b2b_directory'
  | 'csv_import';

export interface CompanySourceEvidence {
  evidence_id: string;
  source_name: string;
  source_url: string;
  source_type: EvidenceSourceType;
  source_record_id: string | null;
  observed_at: string; // ISO date YYYY-MM-DD
  evidence_summary: string;
}

export interface IndustrialCompanyRecord {
  // A. Company identity
  company_id: string;
  company_name: string;
  legal_name: string | null;
  brand_name: string | null;
  company_type: string;
  business_description: string;
  year_established: number | null;
  website: string | null;
  official_company_profile: string | null;
  registration_identifiers: {
    cin?: string | null;
    gstin?: string | null;
    udyam?: string | null;
    source_note?: string | null;
  };

  // B. Location information (Never invent coordinates)
  state: 'Maharashtra';
  district_id: string;
  district: string;
  city: string;
  industrial_area: string | null;
  MIDC_name: string | null;
  full_address: string;
  pincode: string | null;
  latitude: number | null;
  longitude: number | null;
  location_source: string;
  location_verification_status: LocationVerificationStatus;

  // C. Business classification
  enterprise_size: EnterpriseSize;
  business_category: string;
  industry_sector: string;
  manufacturing_type: string;
  product_categories: string[];
  industrial_specialization: string;
  nic_classification: string | null;
  manufacturing_or_trading: ManufacturingOrTrading;
  factory_or_office_or_warehouse: FacilityKind;
  operating_status: OperatingStatus;

  // D. Contact information (Public business channels only — null when unverified)
  public_business_email: string | null;
  public_business_phone: string | null;
  official_contact_page: string | null;
  public_business_address: string;
  contact_person: string | null;
  contact_source: string | null;
  contact_verification_status: ContactVerificationStatus;

  // E. Industrial products and capabilities
  manufactured_products: string[];
  spare_parts_categories: string[];
  machinery_types: string[];
  component_types: string[];
  brands_handled: string[];
  materials_processed: string[];
  manufacturing_capabilities: string[];
  technical_services: string[];
  certifications: string[];

  // F. INDIQ procurement information (Never assume stock or opt-in)
  supplies_spare_parts: boolean;
  purchases_spare_parts: boolean;
  manufactures_components: boolean;
  industrial_equipment_supplier: boolean;
  inventory_sharing_opt_in: boolean;
  inventory_categories: string[];
  stock_availability: StockAvailabilityStatus;
  last_stock_confirmation: string | null;
  rfq_enabled: boolean;

  // G. Verification and provenance
  source_name: string;
  source_url: string;
  source_type: EvidenceSourceType;
  source_record_id: string | null;
  date_discovered: string; // YYYY-MM-DD
  last_verified_at: string; // YYYY-MM-DD
  verification_level: IndustrialVerificationLevel;
  confidence_score: number; // 0-100
  evidence_notes: string;
  conflict_notes: string | null;
  data_quality_status: DataQualityStatus;
  source_evidence: CompanySourceEvidence[];
}

export interface MaharashtraDistrictMaster {
  district_id: string;
  lgd_district_code: number; // Official Local Government Directory (LGD) code (466..500, 665)
  lgd_state_code: 27; // Maharashtra LGD State Code
  state: 'Maharashtra';
  sequence_order: number; // 1..36
  district_name: string;
  marathi_name: string;
  former_or_alt_name: string | null;
  aliases: string[];
  division:
    | 'Pune'
    | 'Konkan'
    | 'Nashik'
    | 'Chhatrapati Sambhajinagar'
    | 'Amravati'
    | 'Nagpur';
  headquarters: string;
  phase: ResearchPhase;
  phase_label: string;
  major_midc_zones: string[];
  key_industrial_clusters: string[];
  administrative_source: string;
  last_checked_date: string; // ISO YYYY-MM-DD
}

export type MidcAreaClassification =
  | 'midc_industrial_area'
  | 'additional_midc_industrial_area'
  | 'growth_centre'
  | 'private_industrial_estate'
  | 'sez'
  | 'industrial_park'
  | 'proposed_industrial_development';

export type MidcOperationalStatus = 'operational' | 'proposed' | 'unknown';

export type MidcConfidenceLevel = 'high' | 'medium' | 'low' | 'unverified';

export interface MidcIndustrialAreaRecord {
  registry_id: string; // Internal INDIQ slug (NOT an official MIDC GIS ID)
  official_midc_name: string;
  midc_area_id: string | null; // Official MIDC GIS portal ID — strictly null unless verified from gis.midcindia.org
  district_id: string;
  lgd_district_code: number;
  district_name: string;
  taluka: string | null;
  area_classification: MidcAreaClassification;
  operational_status: MidcOperationalStatus;
  coordinates: { lat: number; lng: number } | null; // Strictly null unless verified from official GIS/survey
  boundary_geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  } | null;
  source_url: string;
  verification_date: string; // ISO YYYY-MM-DD
  geometry_source: string;
  confidence: MidcConfidenceLevel;
  notes: string;
}

export interface DistrictUdyamAggregateRecord {
  district_id: string;
  lgd_district_code: number;
  district_name: string;
  state: 'Maharashtra';
  reporting_period: string;
  data_status: 'official_ogd_imported' | 'pending_official_ogd_import';
  manufacturing_msmes: number | null;
  services_msmes: number | null;
  total_registered_msmes: number | null;
  enterprise_categories: {
    micro: number | null;
    small: number | null;
    medium: number | null;
  };
  source_name: string;
  source_url: string;
  license: string;
  updated_at: string;
  methodology_note: string;
}

export interface CompanyCorrectionAuditEntry {
  audit_id: string;
  company_id: string;
  company_name: string;
  district_id: string;
  corrected_at: string;
  field: string;
  previous_value: string;
  corrected_value: string;
  reason: string;
}

export interface DistrictQualityMetrics {
  district_id: string;
  lgd_district_code: number;
  district_name: string;
  marathi_name: string;
  division: MaharashtraDistrictMaster['division'];
  aliases: string[];
  administrative_reconciled: boolean;
  // Research progress vs verification confidence (kept explicitly separate!)
  research_status: DistrictResearchStatus;
  verification_confidence_tier: 'high' | 'moderate' | 'preliminary' | 'unverified';
  // Industrial-area source coverage
  industrial_areas_registered: number;
  midc_official_id_verified_count: number;
  industrial_areas_with_verified_coords: number;
  // Company evidence counts
  company_records_count: number;
  official_website_evidence_count: number;
  direct_contact_evidence_count: number; // Actual public email or phone present
  website_only_contact_count: number; // Website URL present, email/phone missing
  address_complete_count: number; // Full address + valid Maharashtra 6-digit PIN
  valid_pincode_count: number;
  geocoded_company_count: number; // latitude !== null && longitude !== null
  duplicate_queue_count: number;
  rejected_out_of_district_count: number;
  operating_status_active_count: number;
  operating_status_unknown_count: number;
  verification_levels: Record<IndustrialVerificationLevel, number>;
  oldest_observed_at: string | null;
  newest_observed_at: string | null;
  udyam_aggregate_status: DistrictUdyamAggregateRecord['data_status'];
  research_gaps: string[];
}

export interface MaharashtraQualitySummary {
  generated_at: string;
  districts_total: number;
  districts_reconciled: number;
  districts_research_completed: number;
  districts_with_unresolved_verification: number;
  total_midc_registry_entries: number;
  total_companies: number;
  total_with_official_website: number;
  total_with_direct_contact: number;
  total_website_only_unverified_contact: number;
  total_address_complete: number;
  total_geocoded_companies: number;
  total_duplicate_queue: number;
  total_operating_status_unknown: number;
  udyam_official_imported_districts: number;
  districts: DistrictQualityMetrics[];
}

export interface RejectedLeadRecord {
  company_name: string;
  claimed_location: string;
  actual_location: string;
  reason: string;
  source_url: string;
}

export interface DistrictResearchProgress {
  district_id: string;
  district_name: string;
  sequence_order: number;
  phase: ResearchPhase;
  status: DistrictResearchStatus;
  started_at: string | null;
  completed_at: string | null;
  last_updated_at: string;
  sources_consulted: string[];
  industrial_areas_mapped: string[];
  total_raw_leads_reviewed: number;
  companies_imported: number;
  duplicates_detected: number;
  out_of_district_rejected: number;
  rejected_leads: RejectedLeadRecord[];
  data_gaps_and_notes: string[];
  next_recommended_district_id: string | null;
  checkpoint_version: string;
}

export interface DuplicateReviewItem {
  id: string;
  district_id: string;
  district_name: string;
  primary_company_id: string;
  primary_company_name: string;
  candidate_company_name: string;
  candidate_address: string;
  candidate_website: string | null;
  match_reason: string;
  similarity_score: number; // 0-100
  relationship_hypothesis: 'possible_duplicate' | 'subsidiary_or_jv' | 'branch_plant';
  status: 'pending_review' | 'kept_separate' | 'marked_subsidiary' | 'merged';
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string;
}

export interface DistrictImportJob {
  job_id: string;
  district_id: string;
  district_name: string;
  source_label: string;
  triggered_by: string;
  created_at: string;
  total_rows: number;
  inserted_count: number;
  updated_count: number;
  duplicate_flagged_count: number;
  rejected_count: number;
  status: 'completed' | 'completed_with_warnings' | 'failed';
  notes: string[];
}

export interface DistrictCompletionReport {
  district_id: string;
  district_name: string;
  sequence_order: number;
  phase: ResearchPhase;
  status: DistrictResearchStatus;
  generated_at: string;
  sources_consulted: string[];
  industrial_areas_and_midc_found: string[];
  totals: {
    raw_leads_reviewed: number;
    companies_imported: number;
    duplicates_flagged_for_review: number;
    out_of_district_rejected: number;
    with_official_website: number;
    with_public_contact_channel: number;
    with_verified_coordinates: number;
    with_confirmed_stock: number;
  };
  breakdown_by_category: Array<{ category: string; count: number }>;
  breakdown_by_enterprise_size: Array<{ size: EnterpriseSize; count: number }>;
  breakdown_by_business_model: Array<{ model: ManufacturingOrTrading; count: number }>;
  breakdown_by_verification_level: Array<{
    level: IndustrialVerificationLevel;
    label: string;
    count: number;
  }>;
  coverage_honesty_notes: {
    registered_msme_universe_note: string;
    publicly_discoverable_scope_note: string;
    verified_active_scope_note: string;
    confirmed_stock_scope_note: string;
  };
  rejected_out_of_district: RejectedLeadRecord[];
  known_data_gaps: string[];
  resumable_checkpoint: {
    completed_district_ids: string[];
    current_checkpoint_district_id: string;
    next_queued_district_id: string | null;
    next_queued_district_name: string | null;
  };
}

export interface MaharashtraDatabaseOverview {
  total_districts: number;
  districts_researched: number;
  districts_imported: number;
  districts_in_progress: number;
  districts_pending: number;
  total_companies_discovered: number;
  total_corroborated_or_higher: number;
  total_website_or_record_verified: number;
  total_business_verified: number;
  total_supplier_verified: number;
  total_inventory_verified: number;
  total_manufacturers: number;
  total_dealers_and_distributors: number;
  total_with_public_contact: number;
  total_with_verified_coordinates: number;
  total_duplicate_candidates: number;
  total_requiring_review: number;
  last_research_date: string;
  active_checkpoint: {
    last_completed_district: string;
    next_district_id: string | null;
    next_district_name: string | null;
  };
}
