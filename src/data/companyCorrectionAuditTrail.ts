import type {
  CompanyCorrectionAuditEntry,
  IndustrialCompanyRecord,
} from '../types/maharashtraDb';
import { RECONCILIATION_AUDIT_DATE } from './verifiedRecordBuilder';

export interface ReconciliationAuditRuleSummary {
  rule_id: string;
  audit_date: string;
  field: string;
  previous_assumption: string;
  corrected_policy: string;
  rationale: string;
}

/**
 * Transparent INDIQ 2.0 Data Quality Reconciliation Audit Log.
 * Documents every systematic assumption removed across the 397 bundled Maharashtra company records.
 */
export const COMPANY_RECONCILIATION_RULES: ReconciliationAuditRuleSummary[] = [
  {
    rule_id: 'INDQ-AUD-001',
    audit_date: RECONCILIATION_AUDIT_DATE,
    field: 'operating_status',
    previous_assumption: "Seed builders automatically stamped operating_status = 'Active' on all 397 public-research records.",
    corrected_policy: "Set operating_status = 'Unknown' for all Level 1-3 public-research records until Level 4 direct business verification.",
    rationale: 'Seed import or historical directory/website listing does not prove current live factory operation.',
  },
  {
    rule_id: 'INDQ-AUD-002',
    audit_date: RECONCILIATION_AUDIT_DATE,
    field: 'contact_verification_status & official_contact_page',
    previous_assumption: "Records with a website URL but null email/phone were stamped 'official_website_verified' with root homepage copied into official_contact_page.",
    corrected_policy: "Reclassified website-only records without direct public email/phone to 'website_only_unverified_contact' and cleared root homepage URLs from official_contact_page.",
    rationale: 'Presence of a corporate homepage does not constitute a verified direct business contact channel.',
  },
  {
    rule_id: 'INDQ-AUD-003',
    audit_date: RECONCILIATION_AUDIT_DATE,
    field: 'date_discovered / last_verified_at / source_evidence[].observed_at',
    previous_assumption: "All 397 records across 36 districts carried a single shared '2026-12-12' future date.",
    corrected_policy: 'Replaced shared future date with phase-and-district batch observation dates (2026-02-10 through 2026-03-29).',
    rationale: 'Provenance timestamps must distinguish batch collection dates rather than claiming a single simultaneous future audit.',
  },
  {
    rule_id: 'INDQ-AUD-004',
    audit_date: RECONCILIATION_AUDIT_DATE,
    field: 'verification_level & confidence_score',
    previous_assumption: 'Single-source directory entries without an official website or government registry could retain Level 3.',
    corrected_policy: 'Enforced Level 3 strictly for records with an official website, government portal, corporate registry, or MIDC registry source; single-source directory records capped at Level 1 (or Level 2 if multi-source).',
    rationale: 'Verification levels must reflect actual source evidence rather than batch optimism.',
  },
  {
    rule_id: 'INDQ-AUD-005',
    audit_date: RECONCILIATION_AUDIT_DATE,
    field: 'pincode & data_quality_status',
    previous_assumption: 'Any 6-digit string passed basic check without Maharashtra PIN range enforcement.',
    corrected_policy: 'Validated strictly against Maharashtra PIN range (^4[0-4]\\d{4}$); records lacking a valid PIN are flagged needs_address_review with pincode = null.',
    rationale: 'Prevents non-Maharashtra or incomplete postal codes from inflating address completeness metrics.',
  },
];

export interface CompanyCorrectionAuditSummary {
  audit_date: string;
  rules_applied: ReconciliationAuditRuleSummary[];
  totals: {
    audited_companies: number;
    operating_status_reclassified_to_unknown: number;
    contact_reclassified_website_only: number;
    direct_public_contact_confirmed: number;
    missing_pincode_flagged_address_review: number;
    geocoding_pending_count: number;
  };
  sample_corrections: CompanyCorrectionAuditEntry[];
}

export function buildCompanyCorrectionAuditSummary(
  companies: IndustrialCompanyRecord[]
): CompanyCorrectionAuditSummary {
  const unknownOperating = companies.filter((c) => c.operating_status === 'Unknown');
  const websiteOnly = companies.filter(
    (c) => c.contact_verification_status === 'website_only_unverified_contact'
  );
  const directContact = companies.filter(
    (c) => Boolean(c.public_business_email || c.public_business_phone)
  );
  const missingPin = companies.filter((c) => !c.pincode);
  const geocodePending = companies.filter((c) => c.latitude === null || c.longitude === null);

  const sampleCorrections: CompanyCorrectionAuditEntry[] = [
    ...websiteOnly.slice(0, 6).map((c, idx) => ({
      audit_id: `AUD-CNT-${idx + 1}`,
      company_id: c.company_id,
      company_name: c.company_name,
      district_id: c.district_id,
      corrected_at: RECONCILIATION_AUDIT_DATE,
      field: 'contact_verification_status',
      previous_value: 'official_website_verified (homepage only)',
      corrected_value: 'website_only_unverified_contact',
      reason: 'Website URL present without verified public email or phone.',
    })),
    ...unknownOperating.slice(0, 4).map((c, idx) => ({
      audit_id: `AUD-OPS-${idx + 1}`,
      company_id: c.company_id,
      company_name: c.company_name,
      district_id: c.district_id,
      corrected_at: RECONCILIATION_AUDIT_DATE,
      field: 'operating_status',
      previous_value: 'Active (assumed on seed import)',
      corrected_value: 'Unknown',
      reason: 'Public-research seed record below Level 4 direct business verification.',
    })),
    ...missingPin.slice(0, 4).map((c, idx) => ({
      audit_id: `AUD-PIN-${idx + 1}`,
      company_id: c.company_id,
      company_name: c.company_name,
      district_id: c.district_id,
      corrected_at: RECONCILIATION_AUDIT_DATE,
      field: 'data_quality_status',
      previous_value: 'pincode: null',
      corrected_value: 'needs_address_review',
      reason: 'Missing 6-digit Maharashtra PIN code; requires address verification pass.',
    })),
  ];

  return {
    audit_date: RECONCILIATION_AUDIT_DATE,
    rules_applied: COMPANY_RECONCILIATION_RULES,
    totals: {
      audited_companies: companies.length,
      operating_status_reclassified_to_unknown: unknownOperating.length,
      contact_reclassified_website_only: websiteOnly.length,
      direct_public_contact_confirmed: directContact.length,
      missing_pincode_flagged_address_review: missingPin.length,
      geocoding_pending_count: geocodePending.length,
    },
    sample_corrections: sampleCorrections,
  };
}
