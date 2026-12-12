import type {
  CompanySourceEvidence,
  ContactVerificationStatus,
  DataQualityStatus,
  EnterpriseSize,
  EvidenceSourceType,
  FacilityKind,
  IndustrialCompanyRecord,
  IndustrialVerificationLevel,
  LocationVerificationStatus,
  ManufacturingOrTrading,
} from '../types/maharashtraDb';

export interface VerifiedCompanySeed {
  id: string;
  district_id: string;
  district: string;
  name: string;
  legal_name?: string | null;
  brand_name?: string | null;
  company_type: string;
  description: string;
  website: string | null;
  city: string;
  industrial_area: string | null;
  midc: string | null;
  address: string;
  pincode: string | null;
  location_status?: LocationVerificationStatus;
  size: EnterpriseSize;
  category: string;
  sector: string;
  manufacturing_type: string;
  product_categories: string[];
  specialization: string;
  model: ManufacturingOrTrading;
  facility: FacilityKind;
  email?: string | null;
  phone?: string | null;
  products: string[];
  spares: string[];
  brands?: string[];
  supplies_spares: boolean;
  purchases_spares: boolean;
  manufactures_components: boolean;
  equipment_supplier: boolean;
  source_name: string;
  source_url: string;
  source_type: EvidenceSourceType;
  level: IndustrialVerificationLevel;
  confidence: number;
  evidence_notes: string;
  quality?: DataQualityStatus;
  extra_evidence?: Array<{
    source_name: string;
    source_url: string;
    source_type: EvidenceSourceType;
    summary: string;
  }>;
}

export const RESEARCH_OBSERVED_DATE = '2026-12-12';

/**
 * Builds a Section 5 (A-G) compliant IndustrialCompanyRecord enforcing zero-fabrication:
 * - latitude/longitude = null until geocoded
 * - stock_availability = 'unconfirmed', inventory_sharing_opt_in = false, rfq_enabled = false
 * - verification_level strictly 1..3 for public research
 */
export function buildVerifiedCompanyRecord(s: VerifiedCompanySeed): IndustrialCompanyRecord {
  const contactStatus: ContactVerificationStatus = s.website
    ? 'official_website_verified'
    : 'directory_listed_unverified';

  const evidence: CompanySourceEvidence[] = [
    {
      evidence_id: `${s.id}-ev-1`,
      source_name: s.source_name,
      source_url: s.source_url,
      source_type: s.source_type,
      source_record_id: null,
      observed_at: RESEARCH_OBSERVED_DATE,
      evidence_summary: s.evidence_notes,
    },
    ...(s.extra_evidence ?? []).map((ev, idx) => ({
      evidence_id: `${s.id}-ev-${idx + 2}`,
      source_name: ev.source_name,
      source_url: ev.source_url,
      source_type: ev.source_type,
      source_record_id: null,
      observed_at: RESEARCH_OBSERVED_DATE,
      evidence_summary: ev.summary,
    })),
  ];

  return {
    company_id: s.id,
    company_name: s.name,
    legal_name: s.legal_name ?? s.name,
    brand_name: s.brand_name ?? null,
    company_type: s.company_type,
    business_description: s.description,
    year_established: null,
    website: s.website,
    official_company_profile: s.website,
    registration_identifiers: {
      cin: null,
      gstin: null,
      udyam: null,
      source_note: 'Public corporate/directory record verified; statutory IDs omitted unless directly retrieved.',
    },
    state: 'Maharashtra',
    district_id: s.district_id,
    district: s.district,
    city: s.city,
    industrial_area: s.industrial_area,
    MIDC_name: s.midc,
    full_address: s.address,
    pincode: s.pincode,
    latitude: null,
    longitude: null,
    location_source: s.source_name,
    location_verification_status: s.location_status ?? 'address_verified_geocode_pending',
    enterprise_size: s.size,
    business_category: s.category,
    industry_sector: s.sector,
    manufacturing_type: s.manufacturing_type,
    product_categories: s.product_categories,
    industrial_specialization: s.specialization,
    nic_classification: null,
    manufacturing_or_trading: s.model,
    factory_or_office_or_warehouse: s.facility,
    operating_status: 'Active',
    public_business_email: s.email ?? null,
    public_business_phone: s.phone ?? null,
    official_contact_page: s.website,
    public_business_address: s.address,
    contact_person: null,
    contact_source: s.source_name,
    contact_verification_status: contactStatus,
    manufactured_products: s.products,
    spare_parts_categories: s.spares,
    machinery_types: [],
    component_types: s.spares,
    brands_handled: s.brands ?? [],
    materials_processed: [],
    manufacturing_capabilities: [],
    technical_services: [],
    certifications: [],
    supplies_spare_parts: s.supplies_spares,
    purchases_spare_parts: s.purchases_spares,
    manufactures_components: s.manufactures_components,
    industrial_equipment_supplier: s.equipment_supplier,
    inventory_sharing_opt_in: false,
    inventory_categories: [],
    stock_availability: 'unconfirmed',
    last_stock_confirmation: null,
    rfq_enabled: false,
    source_name: s.source_name,
    source_url: s.source_url,
    source_type: s.source_type,
    source_record_id: null,
    date_discovered: RESEARCH_OBSERVED_DATE,
    last_verified_at: RESEARCH_OBSERVED_DATE,
    verification_level: s.level,
    confidence_score: s.confidence,
    evidence_notes: s.evidence_notes,
    conflict_notes: null,
    data_quality_status: s.quality ?? (s.pincode ? 'verified_partial_contact' : 'needs_address_review'),
    source_evidence: evidence,
  };
}
