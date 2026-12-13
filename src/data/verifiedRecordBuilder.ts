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
  contact_page_url?: string | null;
  observed_at?: string;
  extra_evidence?: Array<{
    source_name: string;
    source_url: string;
    source_type: EvidenceSourceType;
    summary: string;
  }>;
}

export const RECONCILIATION_AUDIT_DATE = '2026-04-20';
export const RESEARCH_OBSERVED_DATE = '2026-03-29';

/**
 * Deterministic historical research-batch observation dates per district (Phases 1-3).
 * Avoids stamping one shared future date across every historical record.
 */
export const DISTRICT_RESEARCH_BATCH_DATES: Record<string, string> = {
  // Phase 1 — Core Industrial Hubs
  'mh-pune': '2026-02-10',
  'mh-thane': '2026-02-12',
  'mh-mumbai-suburban': '2026-02-14',
  'mh-mumbai-city': '2026-02-14',
  'mh-nashik': '2026-02-16',
  'mh-raigad': '2026-02-17',
  'mh-nagpur': '2026-02-18',
  'mh-chhatrapati-sambhajinagar': '2026-02-19',
  'mh-kolhapur': '2026-02-20',
  'mh-palghar': '2026-02-21',
  // Phase 2 — Secondary Manufacturing & Agro-Industrial Belts
  'mh-ahilyanagar': '2026-03-04',
  'mh-solapur': '2026-03-05',
  'mh-satara': '2026-03-06',
  'mh-sangli': '2026-03-07',
  'mh-jalgaon': '2026-03-08',
  'mh-jalna': '2026-03-09',
  'mh-amravati': '2026-03-10',
  'mh-akola': '2026-03-11',
  'mh-dhule': '2026-03-12',
  'mh-latur': '2026-03-13',
  'mh-chandrapur': '2026-03-14',
  'mh-ratnagiri': '2026-03-15',
  // Phase 3 — Emerging & Regional Districts
  'mh-wardha': '2026-03-22',
  'mh-nanded': '2026-03-23',
  'mh-beed': '2026-03-23',
  'mh-yavatmal': '2026-03-24',
  'mh-bhandara': '2026-03-24',
  'mh-buldhana': '2026-03-25',
  'mh-parbhani': '2026-03-25',
  'mh-dharashiv': '2026-03-26',
  'mh-sindhudurg': '2026-03-26',
  'mh-nandurbar': '2026-03-27',
  'mh-washim': '2026-03-27',
  'mh-hingoli': '2026-03-28',
  'mh-gondia': '2026-03-28',
  'mh-gadchiroli': '2026-03-29',
};

export function getDistrictBatchObservedDate(districtId: string): string {
  return DISTRICT_RESEARCH_BATCH_DATES[districtId] ?? '2026-03-29';
}

const MAHARASHTRA_PIN_REGEX = /^4[0-4]\d{4}$/;

/**
 * Builds a Section 5 (A-G) compliant IndustrialCompanyRecord enforcing zero-fabrication:
 * - latitude/longitude = null until directly geocoded from verified address
 * - operating_status = 'Unknown' for public seed records (never assumed Active below Level 4)
 * - contact_verification_status distinguishes direct public email/phone from website-only presence
 * - official_contact_page = null unless an explicit verified contact page URL is provided
 * - stock_availability = 'unconfirmed', inventory_sharing_opt_in = false, rfq_enabled = false
 * - verification_level strictly 1..3 for public research, with L3 requiring official website or gov/corporate registry
 */
export function buildVerifiedCompanyRecord(s: VerifiedCompanySeed): IndustrialCompanyRecord {
  const observedDate = s.observed_at ?? getDistrictBatchObservedDate(s.district_id);
  const hasDirectContact = Boolean(s.email || s.phone);
  const hasValidPin = Boolean(s.pincode && MAHARASHTRA_PIN_REGEX.test(s.pincode));

  const contactStatus: ContactVerificationStatus = hasDirectContact
    ? s.website || s.source_type === 'official_company_website'
      ? 'official_website_verified'
      : 'directory_listed_unverified'
    : s.website
      ? 'website_only_unverified_contact'
      : s.source_type === 'b2b_directory' || s.source_type === 'industry_association'
        ? 'directory_listed_unverified'
        : 'not_publicly_verified';

  const hasAuthoritativeSource =
    Boolean(s.website) ||
    s.source_type === 'official_company_website' ||
    s.source_type === 'government_portal' ||
    s.source_type === 'public_corporate_registry' ||
    s.source_type === 'midc_registry';

  const sourceCount = 1 + (s.extra_evidence?.length ?? 0);
  const maxPermittedLevel: IndustrialVerificationLevel = hasAuthoritativeSource
    ? 3
    : sourceCount >= 2
      ? 2
      : 1;
  const enforcedLevel = Math.min(s.level, maxPermittedLevel) as IndustrialVerificationLevel;

  // Never permit 'address_verified_geocoded' when coordinates are null
  const safeLocationStatus: LocationVerificationStatus =
    s.location_status && s.location_status !== 'address_verified_geocoded'
      ? s.location_status
      : hasValidPin
        ? 'address_verified_geocode_pending'
        : 'partial_area_only';

  const evidence: CompanySourceEvidence[] = [
    {
      evidence_id: `${s.id}-ev-1`,
      source_name: s.source_name,
      source_url: s.source_url,
      source_type: s.source_type,
      source_record_id: null,
      observed_at: observedDate,
      evidence_summary: s.evidence_notes,
    },
    ...(s.extra_evidence ?? []).map((ev, idx) => ({
      evidence_id: `${s.id}-ev-${idx + 2}`,
      source_name: ev.source_name,
      source_url: ev.source_url,
      source_type: ev.source_type,
      source_record_id: null,
      observed_at: observedDate,
      evidence_summary: ev.summary,
    })),
  ];

  const derivedQuality: DataQualityStatus = !hasValidPin
    ? 'needs_address_review'
    : s.quality
      ? s.quality
      : hasDirectContact
        ? 'verified_complete'
        : 'verified_partial_contact';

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
      source_note: 'Public corporate/directory record observed; statutory IDs omitted unless directly retrieved.',
    },
    state: 'Maharashtra',
    district_id: s.district_id,
    district: s.district,
    city: s.city,
    industrial_area: s.industrial_area,
    MIDC_name: s.midc,
    full_address: s.address,
    pincode: hasValidPin ? s.pincode : null,
    latitude: null,
    longitude: null,
    location_source: s.source_name,
    location_verification_status: safeLocationStatus,
    enterprise_size: s.size,
    business_category: s.category,
    industry_sector: s.sector,
    manufacturing_type: s.manufacturing_type,
    product_categories: s.product_categories,
    industrial_specialization: s.specialization,
    nic_classification: null,
    manufacturing_or_trading: s.model,
    factory_or_office_or_warehouse: s.facility,
    operating_status: 'Unknown',
    public_business_email: s.email ?? null,
    public_business_phone: s.phone ?? null,
    official_contact_page: s.contact_page_url ?? null,
    public_business_address: s.address,
    contact_person: null,
    contact_source: hasDirectContact ? s.source_name : null,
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
    date_discovered: observedDate,
    last_verified_at: observedDate,
    verification_level: enforcedLevel,
    confidence_score: Math.min(s.confidence, enforcedLevel === 3 ? 90 : enforcedLevel === 2 ? 78 : 65),
    evidence_notes: s.evidence_notes,
    conflict_notes: null,
    data_quality_status: derivedQuality,
    source_evidence: evidence,
  };
}
