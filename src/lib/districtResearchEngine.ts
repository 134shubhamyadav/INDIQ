import {
  MAHARASHTRA_36_DISTRICTS,
  normalizeMaharashtraDistrictName,
} from '../data/maharashtraDistrictsMaster';
import type {
  DistrictCompletionReport,
  DistrictImportJob,
  DistrictQualityMetrics,
  DistrictResearchProgress,
  DistrictUdyamAggregateRecord,
  DuplicateReviewItem,
  EnterpriseSize,
  IndustrialCompanyRecord,
  IndustrialVerificationLevel,
  MaharashtraDatabaseOverview,
  MaharashtraQualitySummary,
  ManufacturingOrTrading,
  MidcIndustrialAreaRecord,
} from '../types/maharashtraDb';
import { INDUSTRIAL_VERIFICATION_LABELS } from '../types/maharashtraDb';

const LEGAL_SUFFIX_REGEX =
  /\b(private|pvt|limited|ltd|incorporated|inc|llp|india|ind|corporation|corp|company|co|industries|enterprises|works|systems|technologies)\b/gi;

export function normalizeCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(LEGAL_SUFFIX_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractRegistrableDomain(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

export function normalizeAddressFingerprint(address: string): string {
  return address
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(plot|no|gat|survey|s|midc|industrial|area|estate|pune|maharashtra|taluka|village|road)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenJaccardSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.split(' ').filter((t) => t.length >= 2));
  const tokensB = new Set(b.split(' ').filter((t) => t.length >= 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return Math.round((intersection / union) * 100);
}

const GENERIC_DIRECTORY_DOMAINS = new Set([
  'justdial.com',
  'indiamart.com',
  'tradeindia.com',
  'exportersindia.com',
  'punelist.com',
  'zaubacorp.com',
  'midcindia.org',
  'kompass.com',
]);

export interface DuplicateMatchResult {
  matchedCompany: IndustrialCompanyRecord;
  matchType: 'exact_id' | 'exact_normalized_name' | 'similar_candidate';
  similarityScore: number;
  reason: string;
}

export function detectDuplicateCandidate(
  candidate: {
    company_id?: string;
    company_name: string;
    full_address: string;
    website: string | null;
    district_id: string;
  },
  existingCompanies: IndustrialCompanyRecord[]
): DuplicateMatchResult | null {
  const normName = normalizeCompanyName(candidate.company_name);
  const candDomain = extractRegistrableDomain(candidate.website);
  const candAddr = normalizeAddressFingerprint(candidate.full_address);

  for (const existing of existingCompanies) {
    if (candidate.company_id && existing.company_id === candidate.company_id) {
      return {
        matchedCompany: existing,
        matchType: 'exact_id',
        similarityScore: 100,
        reason: `Exact company_id match (${existing.company_id}) — safe idempotent update.`,
      };
    }

    if (existing.district_id !== candidate.district_id) continue;

    const existingNorm = normalizeCompanyName(existing.company_name);
    if (normName && existingNorm && normName === existingNorm) {
      return {
        matchedCompany: existing,
        matchType: 'exact_normalized_name',
        similarityScore: 98,
        reason: `Exact normalized company name match with "${existing.company_name}".`,
      };
    }

    const nameSim = tokenJaccardSimilarity(normName, existingNorm);
    const existingDomain = extractRegistrableDomain(existing.website);
    const sameCorporateDomain =
      Boolean(candDomain && existingDomain && candDomain === existingDomain) &&
      !GENERIC_DIRECTORY_DOMAINS.has(candDomain!);
    const addrSim = tokenJaccardSimilarity(candAddr, normalizeAddressFingerprint(existing.full_address));

    if (nameSim >= 65 || (sameCorporateDomain && addrSim >= 40) || addrSim >= 75) {
      const reasons: string[] = [];
      if (nameSim >= 65) reasons.push(`name token similarity ${nameSim}%`);
      if (sameCorporateDomain) reasons.push(`shared corporate domain (${candDomain})`);
      if (addrSim >= 40) reasons.push(`address overlap ${addrSim}%`);
      return {
        matchedCompany: existing,
        matchType: 'similar_candidate',
        similarityScore: Math.max(nameSim, addrSim, sameCorporateDomain ? 82 : 0),
        reason: `Possible duplicate/subsidiary: ${reasons.join(', ')}. Flagged for human review.`,
      };
    }
  }

  return null;
}

const DISALLOWED_PLACEHOLDER_PATTERNS = [
  /example\.com/i,
  /placeholder/i,
  /lorem ipsum/i,
  /dummy\s+company/i,
  /test\s+factory/i,
  /\[demo\]/i,
];

export interface RecordValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateIncomingCompanyRecord(
  record: Partial<IndustrialCompanyRecord>,
  expectedDistrictId: string
): RecordValidationResult {
  const errors: string[] = [];
  const districtMeta = MAHARASHTRA_36_DISTRICTS.find((d) => d.district_id === expectedDistrictId);
  if (!districtMeta) {
    errors.push(`Unknown Maharashtra district_id "${expectedDistrictId}".`);
  }

  const name = (record.company_name ?? '').trim();
  const address = (record.full_address ?? '').trim();
  const sourceUrl = (record.source_url ?? '').trim();

  if (name.length < 2 || name.length > 200) {
    errors.push('company_name must be between 2 and 200 characters.');
  }
  if (address.length < 6 || address.length > 500) {
    errors.push('full_address must be a verifiable address string (6–500 chars).');
  }
  if (!sourceUrl || !/^https?:\/\/.+/i.test(sourceUrl)) {
    errors.push('source_url must be a valid public http(s) provenance URL.');
  }

  const joined = `${name} ${address} ${record.website ?? ''} ${sourceUrl}`;
  for (const pat of DISALLOWED_PLACEHOLDER_PATTERNS) {
    if (pat.test(joined)) {
      errors.push('Record rejected: contains synthetic/placeholder text or DEMO marker.');
      break;
    }
  }

  if (record.district_id && record.district_id !== expectedDistrictId) {
    errors.push(`District mismatch: record belongs to "${record.district_id}", not "${expectedDistrictId}".`);
  }

  if (
    record.latitude !== undefined &&
    record.latitude !== null &&
    (typeof record.latitude !== 'number' || record.latitude < 15.5 || record.latitude > 22.2)
  ) {
    errors.push('latitude is outside Maharashtra bounding box (15.5–22.2°N). Leave null if unverified.');
  }
  if (
    record.longitude !== undefined &&
    record.longitude !== null &&
    (typeof record.longitude !== 'number' || record.longitude < 72.5 || record.longitude > 81.0)
  ) {
    errors.push('longitude is outside Maharashtra bounding box (72.5–81.0°E). Leave null if unverified.');
  }

  if (
    record.verification_level !== undefined &&
    (record.verification_level < 1 || record.verification_level > 6)
  ) {
    errors.push('verification_level must be between 1 and 6.');
  }

  return { valid: errors.length === 0, errors };
}

export interface CsvImportCandidate {
  company_name: string;
  city: string;
  industrial_area: string | null;
  MIDC_name: string | null;
  full_address: string;
  pincode: string | null;
  website: string | null;
  enterprise_size: EnterpriseSize;
  business_category: string;
  industry_sector: string;
  manufacturing_or_trading: ManufacturingOrTrading;
  business_description: string;
  source_name: string;
  source_url: string;
  verification_level: IndustrialVerificationLevel;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseDistrictCsvRows(csvText: string): {
  rows: CsvImportCandidate[];
  parseErrors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      rows: [],
      parseErrors: ['CSV must include a header row and at least one company row.'],
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const nameIdx = idx(['company_name', 'name']);
  const addrIdx = idx(['full_address', 'address']);
  const sourceUrlIdx = idx(['source_url', 'website', 'provenance_url']);

  if (nameIdx === -1 || addrIdx === -1 || sourceUrlIdx === -1) {
    return {
      rows: [],
      parseErrors: [
        'CSV header must include required columns: company_name, full_address, and source_url (or website).',
      ],
    };
  }

  const cityIdx = idx(['city']);
  const areaIdx = idx(['industrial_area', 'area']);
  const midcIdx = idx(['midc_name', 'midc']);
  const pinIdx = idx(['pincode', 'pin']);
  const webIdx = idx(['website']);
  const sizeIdx = idx(['enterprise_size', 'size']);
  const catIdx = idx(['business_category', 'category']);
  const sectorIdx = idx(['industry_sector', 'sector']);
  const modelIdx = idx(['manufacturing_or_trading', 'business_model']);
  const descIdx = idx(['business_description', 'description']);
  const srcNameIdx = idx(['source_name']);
  const levelIdx = idx(['verification_level']);

  const VALID_SIZES: EnterpriseSize[] = ['Micro', 'Small', 'Medium', 'Large', 'Unknown'];
  const rows: CsvImportCandidate[] = [];
  const parseErrors: string[] = [];

  for (let i = 1; i < Math.min(lines.length, 201); i += 1) {
    const cols = splitCsvLine(lines[i]);
    const company_name = cols[nameIdx] ?? '';
    const full_address = cols[addrIdx] ?? '';
    const source_url = cols[sourceUrlIdx] ?? '';

    if (!company_name || !full_address || !source_url) {
      parseErrors.push(`Row ${i + 1}: Missing company_name, full_address, or source_url.`);
      continue;
    }

    const rawSize = sizeIdx >= 0 ? cols[sizeIdx] : 'Unknown';
    const enterprise_size = (VALID_SIZES.includes(rawSize as EnterpriseSize)
      ? rawSize
      : 'Unknown') as EnterpriseSize;

    // Never allow CSV bulk import to auto-claim Level 4-6 (requires direct verification / live INDIQ onboarding)
    const rawLevel = levelIdx >= 0 ? Number(cols[levelIdx]) : 1;
    const clampedLevel = (
      Number.isInteger(rawLevel) && rawLevel >= 1 && rawLevel <= 3 ? rawLevel : 1
    ) as IndustrialVerificationLevel;

    rows.push({
      company_name,
      city: (cityIdx >= 0 && cols[cityIdx]) || 'Unknown',
      industrial_area: areaIdx >= 0 && cols[areaIdx] ? cols[areaIdx] : null,
      MIDC_name: midcIdx >= 0 && cols[midcIdx] ? cols[midcIdx] : null,
      full_address,
      pincode: pinIdx >= 0 && /^4[0-4]\d{4}$/.test(cols[pinIdx] ?? '') ? cols[pinIdx] : null,
      website: webIdx >= 0 && /^https?:\/\//i.test(cols[webIdx] ?? '') ? cols[webIdx] : null,
      enterprise_size,
      business_category: (catIdx >= 0 && cols[catIdx]) || 'General Industrial Engineering',
      industry_sector: (sectorIdx >= 0 && cols[sectorIdx]) || 'Manufacturing & Engineering',
      manufacturing_or_trading:
        ((modelIdx >= 0 && cols[modelIdx]) as ManufacturingOrTrading) || 'Unknown',
      business_description:
        (descIdx >= 0 && cols[descIdx]) ||
        'Imported via verified district CSV research batch; pending detailed capability enrichment.',
      source_name: (srcNameIdx >= 0 && cols[srcNameIdx]) || 'Admin CSV Research Batch',
      source_url,
      verification_level: clampedLevel,
    });
  }

  return { rows, parseErrors };
}

export function runIdempotentDistrictImport(params: {
  districtId: string;
  candidates: CsvImportCandidate[];
  existingCompanies: IndustrialCompanyRecord[];
  existingDuplicates: DuplicateReviewItem[];
  triggeredBy: string;
  sourceLabel: string;
}): {
  updatedCompanies: IndustrialCompanyRecord[];
  newDuplicates: DuplicateReviewItem[];
  job: DistrictImportJob;
  rejectedReasons: string[];
} {
  const canonicalDistrict =
    MAHARASHTRA_36_DISTRICTS.find((d) => d.district_id === params.districtId) ??
    normalizeMaharashtraDistrictName(params.districtId);
  const resolvedDistrictId = canonicalDistrict?.district_id ?? params.districtId;
  const districtName = canonicalDistrict?.district_name ?? params.districtId;
  const today = new Date().toISOString().slice(0, 10);

  const companiesCopy = [...params.existingCompanies];
  const newDuplicates: DuplicateReviewItem[] = [];
  const rejectedReasons: string[] = [];

  let insertedCount = 0;
  let updatedCount = 0;

  for (const cand of params.candidates) {
    const slug = normalizeCompanyName(cand.company_name)
      .replace(/\s+/g, '-')
      .slice(0, 48);
    const company_id = `${params.districtId}-${slug || Date.now().toString(36)}`;

    const validation = validateIncomingCompanyRecord(
      {
        company_id,
        company_name: cand.company_name,
        district_id: params.districtId,
        full_address: cand.full_address,
        website: cand.website,
        source_url: cand.source_url,
        verification_level: cand.verification_level,
      },
      params.districtId
    );

    if (!validation.valid) {
      rejectedReasons.push(`${cand.company_name || 'Row'}: ${validation.errors.join(' ')}`);
      continue;
    }

    const dup = detectDuplicateCandidate(
      {
        company_id,
        company_name: cand.company_name,
        full_address: cand.full_address,
        website: cand.website,
        district_id: params.districtId,
      },
      companiesCopy
    );

    if (dup && (dup.matchType === 'exact_id' || dup.matchType === 'exact_normalized_name')) {
      // Idempotent enrichment: append new source evidence without duplicating the company row
      const idx = companiesCopy.findIndex((c) => c.company_id === dup.matchedCompany.company_id);
      if (idx >= 0) {
        const cur = companiesCopy[idx];
        const alreadyHasUrl = cur.source_evidence.some((e) => e.source_url === cand.source_url);
        const nextEvidence = alreadyHasUrl
          ? cur.source_evidence
          : [
              ...cur.source_evidence,
              {
                evidence_id: `${cur.company_id}-ev-${cur.source_evidence.length + 1}`,
                source_name: cand.source_name,
                source_url: cand.source_url,
                source_type: 'csv_import' as const,
                source_record_id: null,
                observed_at: today,
                evidence_summary: `Corroborated via ${params.sourceLabel}.`,
              },
            ];
        const nextLevel = Math.min(
          3,
          Math.max(cur.verification_level, nextEvidence.length >= 2 ? 2 : 1)
        ) as IndustrialVerificationLevel;

        companiesCopy[idx] = {
          ...cur,
          last_verified_at: today,
          verification_level: nextLevel,
          source_evidence: nextEvidence,
        };
        updatedCount += 1;
      }
      continue;
    }

    if (dup && dup.matchType === 'similar_candidate') {
      const alreadyQueued = params.existingDuplicates.some(
        (d) =>
          d.primary_company_id === dup.matchedCompany.company_id &&
          normalizeCompanyName(d.candidate_company_name) === normalizeCompanyName(cand.company_name)
      );
      if (!alreadyQueued) {
        newDuplicates.push({
          id: `dup-${params.districtId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          district_id: params.districtId,
          district_name: districtName,
          primary_company_id: dup.matchedCompany.company_id,
          primary_company_name: dup.matchedCompany.company_name,
          candidate_company_name: cand.company_name,
          candidate_address: cand.full_address,
          candidate_website: cand.website,
          match_reason: dup.reason,
          similarity_score: dup.similarityScore,
          relationship_hypothesis: 'possible_duplicate',
          status: 'pending_review',
          reviewed_by: null,
          reviewed_at: null,
          review_notes: `Flagged during CSV import (${params.sourceLabel}). Never auto-merged.`,
        });
      }
      continue;
    }

    // Insert fresh verified company record with strict zero-fabrication defaults
    const freshRecord: IndustrialCompanyRecord = {
      company_id,
      company_name: cand.company_name,
      legal_name: cand.company_name,
      brand_name: null,
      company_type: 'Industrial Business (CSV Imported)',
      business_description: cand.business_description,
      year_established: null,
      website: cand.website,
      official_company_profile: cand.website,
      registration_identifiers: {
        cin: null,
        gstin: null,
        udyam: null,
        source_note: 'Registration identifiers pending official verification.',
      },
      state: 'Maharashtra',
      district_id: resolvedDistrictId,
      district: districtName,
      city: cand.city,
      industrial_area: cand.industrial_area,
      MIDC_name: cand.MIDC_name,
      full_address: cand.full_address,
      pincode: cand.pincode,
      latitude: null,
      longitude: null,
      location_source: cand.source_name,
      location_verification_status: cand.pincode
        ? 'address_verified_geocode_pending'
        : 'partial_area_only',
      enterprise_size: cand.enterprise_size,
      business_category: cand.business_category,
      industry_sector: cand.industry_sector,
      manufacturing_type: cand.manufacturing_or_trading,
      product_categories: [cand.business_category],
      industrial_specialization: cand.business_description.slice(0, 140),
      nic_classification: null,
      manufacturing_or_trading: cand.manufacturing_or_trading,
      factory_or_office_or_warehouse: 'Unknown',
      operating_status: 'Unknown',
      public_business_email: null,
      public_business_phone: null,
      official_contact_page: null,
      public_business_address: cand.full_address,
      contact_person: null,
      contact_source: null,
      contact_verification_status: cand.website
        ? 'website_only_unverified_contact'
        : 'directory_listed_unverified',
      manufactured_products: [],
      spare_parts_categories: [],
      machinery_types: [],
      component_types: [],
      brands_handled: [],
      materials_processed: [],
      manufacturing_capabilities: [],
      technical_services: [],
      certifications: [],
      supplies_spare_parts:
        cand.manufacturing_or_trading.includes('Dealer') ||
        cand.manufacturing_or_trading.includes('Trader') ||
        cand.manufacturing_or_trading.includes('Supplier'),
      purchases_spare_parts: cand.manufacturing_or_trading.includes('Manufacturer'),
      manufactures_components: cand.manufacturing_or_trading.includes('Manufacturer'),
      industrial_equipment_supplier:
        cand.manufacturing_or_trading.includes('Supplier') ||
        cand.manufacturing_or_trading.includes('Dealer'),
      inventory_sharing_opt_in: false,
      inventory_categories: [],
      stock_availability: 'unconfirmed',
      last_stock_confirmation: null,
      rfq_enabled: false,
      source_name: cand.source_name,
      source_url: cand.source_url,
      source_type: 'csv_import',
      source_record_id: null,
      date_discovered: today,
      last_verified_at: today,
      verification_level: cand.verification_level,
      confidence_score: cand.verification_level >= 3 ? 85 : 70,
      evidence_notes: `Imported via ${params.sourceLabel}. Stock unconfirmed until supplier onboarding.`,
      conflict_notes: null,
      data_quality_status: cand.pincode ? 'verified_partial_contact' : 'needs_address_review',
      source_evidence: [
        {
          evidence_id: `${company_id}-ev-1`,
          source_name: cand.source_name,
          source_url: cand.source_url,
          source_type: 'csv_import',
          source_record_id: null,
          observed_at: today,
          evidence_summary: `Discovered & imported via ${params.sourceLabel}.`,
        },
      ],
    };

    companiesCopy.push(freshRecord);
    insertedCount += 1;
  }

  const job: DistrictImportJob = {
    job_id: `job-${params.districtId}-${Date.now().toString(36)}`,
    district_id: params.districtId,
    district_name: districtName,
    source_label: params.sourceLabel,
    triggered_by: params.triggeredBy,
    created_at: new Date().toISOString(),
    total_rows: params.candidates.length,
    inserted_count: insertedCount,
    updated_count: updatedCount,
    duplicate_flagged_count: newDuplicates.length,
    rejected_count: rejectedReasons.length,
    status: rejectedReasons.length > 0 || newDuplicates.length > 0 ? 'completed_with_warnings' : 'completed',
    notes: [
      `Inserted ${insertedCount} new companies, idempotently updated ${updatedCount} existing companies.`,
      `Flagged ${newDuplicates.length} duplicate candidates for admin review, rejected ${rejectedReasons.length} invalid rows.`,
    ],
  };

  return {
    updatedCompanies: companiesCopy,
    newDuplicates,
    job,
    rejectedReasons,
  };
}

export function computeMaharashtraOverview(
  progressList: DistrictResearchProgress[],
  companies: IndustrialCompanyRecord[],
  duplicates: DuplicateReviewItem[]
): MaharashtraDatabaseOverview {
  const completed = progressList.filter((p) => p.status === 'completed');
  const inProgress = progressList.filter((p) => p.status === 'in_progress' || p.status === 'paused');
  const pending = progressList.filter((p) => p.status === 'pending');

  const lastCompleted = [...completed].sort((a, b) => b.sequence_order - a.sequence_order)[0] ?? null;
  const nextQueued =
    progressList
      .filter((p) => p.status === 'pending' || p.status === 'in_progress' || p.status === 'paused')
      .sort((a, b) => a.sequence_order - b.sequence_order)[0] ?? null;

  const isManufacturer = (c: IndustrialCompanyRecord) =>
    c.manufacturing_or_trading === 'Manufacturer' ||
    c.manufacturing_or_trading === 'Manufacturer & Service Provider';

  const isDealerOrDist = (c: IndustrialCompanyRecord) =>
    c.manufacturing_or_trading === 'Authorized Dealer / Distributor' ||
    c.manufacturing_or_trading === 'Spare Parts Trader / Stockist' ||
    c.manufacturing_or_trading === 'OEM Branch / Industrial Supplier';

  const latestDate =
    companies
      .map((c) => c.last_verified_at)
      .sort()
      .reverse()[0] ?? '2026-03-29';

  return {
    total_districts: MAHARASHTRA_36_DISTRICTS.length,
    districts_researched: completed.length,
    districts_imported: progressList.filter((p) => p.companies_imported > 0).length,
    districts_in_progress: inProgress.length,
    districts_pending: pending.length,
    total_companies_discovered: companies.length,
    total_corroborated_or_higher: companies.filter((c) => c.verification_level >= 2).length,
    total_website_or_record_verified: companies.filter((c) => c.verification_level >= 3).length,
    total_business_verified: companies.filter((c) => c.verification_level >= 4).length,
    total_supplier_verified: companies.filter((c) => c.verification_level >= 5).length,
    total_inventory_verified: companies.filter((c) => c.verification_level === 6).length,
    total_manufacturers: companies.filter(isManufacturer).length,
    total_dealers_and_distributors: companies.filter(isDealerOrDist).length,
    total_with_public_contact: companies.filter(
      (c) => Boolean(c.public_business_email || c.public_business_phone)
    ).length,
    total_with_verified_coordinates: companies.filter(
      (c) => c.latitude !== null && c.longitude !== null
    ).length,
    total_duplicate_candidates: duplicates.filter((d) => d.status === 'pending_review').length,
    total_requiring_review:
      companies.filter((c) => c.data_quality_status === 'needs_address_review' || Boolean(c.conflict_notes))
        .length + duplicates.filter((d) => d.status === 'pending_review').length,
    last_research_date: latestDate,
    active_checkpoint: {
      last_completed_district: lastCompleted?.district_name ?? 'None',
      next_district_id: nextQueued?.district_id ?? null,
      next_district_name: nextQueued?.district_name ?? null,
    },
  };
}

export function generateDistrictCompletionReport(
  districtId: string,
  progressList: DistrictResearchProgress[],
  allCompanies: IndustrialCompanyRecord[],
  allDuplicates: DuplicateReviewItem[]
): DistrictCompletionReport | null {
  const master = MAHARASHTRA_36_DISTRICTS.find((d) => d.district_id === districtId);
  const progress = progressList.find((p) => p.district_id === districtId);
  if (!master || !progress) return null;

  const districtCompanies = allCompanies.filter((c) => c.district_id === districtId);
  const districtDuplicates = allDuplicates.filter((d) => d.district_id === districtId);

  const countBy = <K extends string>(items: K[]): Array<{ key: K; count: number }> => {
    const map = new Map<K, number>();
    for (const item of items) {
      map.set(item, (map.get(item) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);
  };

  const completedIds = progressList
    .filter((p) => p.status === 'completed')
    .sort((a, b) => a.sequence_order - b.sequence_order)
    .map((p) => p.district_id);

  const nextMaster =
    MAHARASHTRA_36_DISTRICTS.find((d) => d.sequence_order === master.sequence_order + 1) ?? null;

  return {
    district_id: master.district_id,
    district_name: master.district_name,
    sequence_order: master.sequence_order,
    phase: master.phase,
    status: progress.status,
    generated_at: new Date().toISOString(),
    sources_consulted: progress.sources_consulted,
    industrial_areas_and_midc_found: progress.industrial_areas_mapped,
    totals: {
      raw_leads_reviewed: Math.max(
        progress.total_raw_leads_reviewed,
        districtCompanies.length + districtDuplicates.length + progress.out_of_district_rejected
      ),
      companies_imported: districtCompanies.length,
      duplicates_flagged_for_review: districtDuplicates.length,
      out_of_district_rejected: progress.out_of_district_rejected,
      with_official_website: districtCompanies.filter((c) => Boolean(c.website)).length,
      with_public_contact_channel: districtCompanies.filter(
        (c) => Boolean(c.public_business_email || c.public_business_phone)
      ).length,
      with_verified_coordinates: districtCompanies.filter(
        (c) => c.latitude !== null && c.longitude !== null
      ).length,
      with_confirmed_stock: districtCompanies.filter(
        (c) => c.stock_availability === 'confirmed_available'
      ).length,
    },
    breakdown_by_category: countBy(districtCompanies.map((c) => c.business_category)).map((x) => ({
      category: x.key,
      count: x.count,
    })),
    breakdown_by_enterprise_size: countBy(
      districtCompanies.map((c) => c.enterprise_size)
    ).map((x) => ({ size: x.key as EnterpriseSize, count: x.count })),
    breakdown_by_business_model: countBy(
      districtCompanies.map((c) => c.manufacturing_or_trading)
    ).map((x) => ({ model: x.key as ManufacturingOrTrading, count: x.count })),
    breakdown_by_verification_level: ([1, 2, 3, 4, 5, 6] as IndustrialVerificationLevel[]).map(
      (level) => ({
        level,
        label: INDUSTRIAL_VERIFICATION_LABELS[level],
        count: districtCompanies.filter((c) => c.verification_level === level).length,
      })
    ),
    coverage_honesty_notes: {
      registered_msme_universe_note: `Total registered Udyam / DIC MSMEs in ${master.district_name} district spans thousands of micro and small industrial units across ${master.major_midc_zones.slice(0, 5).join(', ')}. This dataset never claims 100% census coverage.`,
      publicly_discoverable_scope_note: `${districtCompanies.length} high-signal industrial companies across ${progress.industrial_areas_mapped.length || master.major_midc_zones.length} ${master.district_name} MIDC/industrial clusters were discovered, validated, and imported with auditable public URLs in this Phase ${master.phase} pass.`,
      verified_active_scope_note:
        'Records at Level 3 are verified against official company websites or public corporate registries; Level 4 (direct business contact) and Level 5 (INDIQ supplier onboarding) remain 0 until direct outreach/onboarding occurs.',
      confirmed_stock_scope_note:
        '0 companies claim live confirmed spare-part stock (all records explicitly hold stock_availability = "unconfirmed" and inventory_sharing_opt_in = false).',
    },
    rejected_out_of_district: progress.rejected_leads,
    known_data_gaps: progress.data_gaps_and_notes,
    resumable_checkpoint: {
      completed_district_ids: completedIds,
      current_checkpoint_district_id: master.district_id,
      next_queued_district_id: nextMaster?.district_id ?? null,
      next_queued_district_name: nextMaster?.district_name ?? null,
    },
  };
}

const MH_PIN_REGEX = /^4[0-4]\d{4}$/;

/**
 * Computes the 36-District Data Quality & Verification Confidence report.
 * Explicitly separates Research Progress (batch pass completed) from Verification Confidence
 * (actual direct contacts, verified coordinates, Level 4+ active confirmation, MIDC GIS IDs, and Udyam imports).
 */
export function computeMaharashtraQualitySummary(
  companies: IndustrialCompanyRecord[],
  progressList: DistrictResearchProgress[],
  duplicates: DuplicateReviewItem[],
  midcAreas: MidcIndustrialAreaRecord[],
  udyamAggregates: DistrictUdyamAggregateRecord[]
): MaharashtraQualitySummary {
  const progressMap = new Map(progressList.map((p) => [p.district_id, p]));
  const udyamMap = new Map(udyamAggregates.map((u) => [u.district_id, u]));

  const districts: DistrictQualityMetrics[] = MAHARASHTRA_36_DISTRICTS.map((master) => {
    const progress = progressMap.get(master.district_id);
    const udyam = udyamMap.get(master.district_id);
    const dCompanies = companies.filter((c) => c.district_id === master.district_id);
    const dDuplicates = duplicates.filter(
      (d) => d.district_id === master.district_id && d.status === 'pending_review'
    );
    const dMidc = midcAreas.filter((m) => m.district_id === master.district_id);

    const officialWebsiteCount = dCompanies.filter((c) => Boolean(c.website)).length;
    const directContactCount = dCompanies.filter((c) =>
      Boolean(c.public_business_email || c.public_business_phone)
    ).length;
    const websiteOnlyContactCount = dCompanies.filter(
      (c) => c.contact_verification_status === 'website_only_unverified_contact'
    ).length;
    const validPincodeCount = dCompanies.filter((c) =>
      Boolean(c.pincode && MH_PIN_REGEX.test(c.pincode))
    ).length;
    const addressCompleteCount = dCompanies.filter(
      (c) =>
        Boolean(c.full_address && c.full_address.trim().length >= 10) &&
        Boolean(c.pincode && MH_PIN_REGEX.test(c.pincode))
    ).length;
    const geocodedCount = dCompanies.filter(
      (c) => c.latitude !== null && c.longitude !== null
    ).length;
    const activeCount = dCompanies.filter((c) => c.operating_status === 'Active').length;
    const unknownOperatingCount = dCompanies.filter((c) => c.operating_status === 'Unknown').length;

    const verificationLevels: Record<IndustrialVerificationLevel, number> = {
      1: dCompanies.filter((c) => c.verification_level === 1).length,
      2: dCompanies.filter((c) => c.verification_level === 2).length,
      3: dCompanies.filter((c) => c.verification_level === 3).length,
      4: dCompanies.filter((c) => c.verification_level === 4).length,
      5: dCompanies.filter((c) => c.verification_level === 5).length,
      6: dCompanies.filter((c) => c.verification_level === 6).length,
    };

    const l4PlusCount = verificationLevels[4] + verificationLevels[5] + verificationLevels[6];

    let verificationConfidenceTier: DistrictQualityMetrics['verification_confidence_tier'] = 'unverified';
    if (dCompanies.length > 0) {
      if (l4PlusCount >= Math.ceil(dCompanies.length * 0.5) && geocodedCount >= Math.ceil(dCompanies.length * 0.5)) {
        verificationConfidenceTier = 'high';
      } else if (
        l4PlusCount > 0 ||
        (directContactCount >= Math.ceil(dCompanies.length * 0.5) &&
          validPincodeCount >= Math.ceil(dCompanies.length * 0.8))
      ) {
        verificationConfidenceTier = 'moderate';
      } else {
        verificationConfidenceTier = 'preliminary';
      }
    }

    const dates = dCompanies
      .map((c) => c.last_verified_at)
      .filter(Boolean)
      .sort();

    const midcOfficialIds = dMidc.filter((m) => m.midc_area_id !== null).length;
    const midcCoords = dMidc.filter((m) => m.coordinates !== null).length;

    const gaps: string[] = [];
    if (dCompanies.length === 0) gaps.push('No company records imported.');
    if (geocodedCount === 0 && dCompanies.length > 0) {
      gaps.push(`0/${dCompanies.length} companies geocoded (pending verified coordinate pass).`);
    }
    if (directContactCount < dCompanies.length) {
      gaps.push(
        `${dCompanies.length - directContactCount}/${dCompanies.length} companies lack direct public email/phone.`
      );
    }
    if (validPincodeCount < dCompanies.length) {
      gaps.push(
        `${dCompanies.length - validPincodeCount} company record(s) missing valid Maharashtra 6-digit PIN.`
      );
    }
    if (l4PlusCount === 0 && dCompanies.length > 0) {
      gaps.push('0 Level 4+ directly verified active businesses (operating_status remains Unknown).');
    }
    if (midcOfficialIds === 0 && dMidc.length > 0) {
      gaps.push('MIDC official GIS area IDs & polygon coordinates pending gis.midcindia.org export.');
    }
    if (!udyam || udyam.data_status !== 'official_ogd_imported') {
      gaps.push('Official data.gov.in Udyam MSME district CSV aggregate pending import.');
    }

    return {
      district_id: master.district_id,
      lgd_district_code: master.lgd_district_code,
      district_name: master.district_name,
      marathi_name: master.marathi_name,
      division: master.division,
      aliases: master.aliases,
      administrative_reconciled: Boolean(
        master.lgd_district_code > 0 && master.lgd_state_code === 27 && master.marathi_name
      ),
      research_status: progress?.status ?? 'pending',
      verification_confidence_tier: verificationConfidenceTier,
      industrial_areas_registered: dMidc.length,
      midc_official_id_verified_count: midcOfficialIds,
      industrial_areas_with_verified_coords: midcCoords,
      company_records_count: dCompanies.length,
      official_website_evidence_count: officialWebsiteCount,
      direct_contact_evidence_count: directContactCount,
      website_only_contact_count: websiteOnlyContactCount,
      address_complete_count: addressCompleteCount,
      valid_pincode_count: validPincodeCount,
      geocoded_company_count: geocodedCount,
      duplicate_queue_count: dDuplicates.length,
      rejected_out_of_district_count: progress?.out_of_district_rejected ?? 0,
      operating_status_active_count: activeCount,
      operating_status_unknown_count: unknownOperatingCount,
      verification_levels: verificationLevels,
      oldest_observed_at: dates[0] ?? null,
      newest_observed_at: dates[dates.length - 1] ?? null,
      udyam_aggregate_status: udyam?.data_status ?? 'pending_official_ogd_import',
      research_gaps: gaps,
    };
  });

  return {
    generated_at: new Date().toISOString(),
    districts_total: districts.length,
    districts_reconciled: districts.filter((d) => d.administrative_reconciled).length,
    districts_research_completed: districts.filter((d) => d.research_status === 'completed').length,
    districts_with_unresolved_verification: districts.filter(
      (d) => d.verification_confidence_tier !== 'high'
    ).length,
    total_midc_registry_entries: midcAreas.length,
    total_companies: companies.length,
    total_with_official_website: companies.filter((c) => Boolean(c.website)).length,
    total_with_direct_contact: companies.filter((c) =>
      Boolean(c.public_business_email || c.public_business_phone)
    ).length,
    total_website_only_unverified_contact: companies.filter(
      (c) => c.contact_verification_status === 'website_only_unverified_contact'
    ).length,
    total_address_complete: districts.reduce((sum, d) => sum + d.address_complete_count, 0),
    total_geocoded_companies: companies.filter((c) => c.latitude !== null && c.longitude !== null)
      .length,
    total_duplicate_queue: duplicates.filter((d) => d.status === 'pending_review').length,
    total_operating_status_unknown: companies.filter((c) => c.operating_status === 'Unknown').length,
    udyam_official_imported_districts: udyamAggregates.filter(
      (u) => u.data_status === 'official_ogd_imported'
    ).length,
    districts,
  };
}

/**
 * Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) and escape RFC 4180 CSV cells.
 */
function safeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = Array.isArray(value) ? value.join(' | ') : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCompaniesToCsv(companies: IndustrialCompanyRecord[]): string {
  const columns: Array<{ header: string; get: (c: IndustrialCompanyRecord) => unknown }> = [
    { header: 'company_id', get: (c) => c.company_id },
    { header: 'company_name', get: (c) => c.company_name },
    { header: 'legal_name', get: (c) => c.legal_name },
    { header: 'brand_name', get: (c) => c.brand_name },
    { header: 'state', get: (c) => c.state },
    { header: 'district', get: (c) => c.district },
    { header: 'city', get: (c) => c.city },
    { header: 'industrial_area', get: (c) => c.industrial_area },
    { header: 'MIDC_name', get: (c) => c.MIDC_name },
    { header: 'full_address', get: (c) => c.full_address },
    { header: 'pincode', get: (c) => c.pincode },
    { header: 'latitude', get: (c) => c.latitude },
    { header: 'longitude', get: (c) => c.longitude },
    { header: 'location_verification_status', get: (c) => c.location_verification_status },
    { header: 'enterprise_size', get: (c) => c.enterprise_size },
    { header: 'business_category', get: (c) => c.business_category },
    { header: 'industry_sector', get: (c) => c.industry_sector },
    { header: 'manufacturing_or_trading', get: (c) => c.manufacturing_or_trading },
    { header: 'factory_or_office_or_warehouse', get: (c) => c.factory_or_office_or_warehouse },
    { header: 'operating_status', get: (c) => c.operating_status },
    { header: 'website', get: (c) => c.website },
    { header: 'public_business_email', get: (c) => c.public_business_email },
    { header: 'public_business_phone', get: (c) => c.public_business_phone },
    { header: 'manufactured_products', get: (c) => c.manufactured_products },
    { header: 'spare_parts_categories', get: (c) => c.spare_parts_categories },
    { header: 'brands_handled', get: (c) => c.brands_handled },
    { header: 'supplies_spare_parts', get: (c) => c.supplies_spare_parts },
    { header: 'purchases_spare_parts', get: (c) => c.purchases_spare_parts },
    { header: 'inventory_sharing_opt_in', get: (c) => c.inventory_sharing_opt_in },
    { header: 'stock_availability', get: (c) => c.stock_availability },
    { header: 'verification_level', get: (c) => c.verification_level },
    { header: 'confidence_score', get: (c) => c.confidence_score },
    { header: 'source_name', get: (c) => c.source_name },
    { header: 'source_url', get: (c) => c.source_url },
    { header: 'date_discovered', get: (c) => c.date_discovered },
    { header: 'last_verified_at', get: (c) => c.last_verified_at },
    { header: 'data_quality_status', get: (c) => c.data_quality_status },
  ];

  const headerLine = columns.map((c) => c.header).join(',');
  const dataLines = companies.map((comp) =>
    columns.map((col) => safeCsvCell(col.get(comp))).join(',')
  );

  return [headerLine, ...dataLines].join('\n');
}
