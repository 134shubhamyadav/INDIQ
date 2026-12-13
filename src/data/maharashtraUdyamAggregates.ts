import type { DistrictUdyamAggregateRecord } from '../types/maharashtraDb';
import {
  MAHARASHTRA_36_DISTRICTS,
  normalizeMaharashtraDistrictName,
} from './maharashtraDistrictsMaster';

export const UDYAM_OGD_SOURCE_NAME =
  'Open Government Data (OGD) Platform India — Ministry of Micro, Small & Medium Enterprises (Udyam Registration)';
export const UDYAM_OGD_SOURCE_URL =
  'https://data.gov.in/catalog/udyam-registration-msme-registration';
export const UDYAM_OGD_LICENSE = 'Government Open Data License - India (GODL)';

/**
 * District-level Udyam / MSME Aggregate Dataset for all 36 Maharashtra districts.
 *
 * ZERO-FABRICATION & SEPARATION RULE:
 * - Udyam district aggregates are macro statistical counts ONLY — NEVER treated as a verified
 *   company directory or used to inflate company counts.
 * - Counts remain strictly `null` (`data_status: 'pending_official_ogd_import'`) until an
 *   official district-level CSV/JSON export from data.gov.in is ingested via `parseOfficialUdyamCsv()`.
 */
export const MAHARASHTRA_UDYAM_AGGREGATES: DistrictUdyamAggregateRecord[] =
  MAHARASHTRA_36_DISTRICTS.map((d) => ({
    district_id: d.district_id,
    lgd_district_code: d.lgd_district_code,
    district_name: d.district_name,
    state: 'Maharashtra',
    reporting_period: 'Pending official OGD dataset import',
    data_status: 'pending_official_ogd_import',
    manufacturing_msmes: null,
    services_msmes: null,
    total_registered_msmes: null,
    enterprise_categories: {
      micro: null,
      small: null,
      medium: null,
    },
    source_name: UDYAM_OGD_SOURCE_NAME,
    source_url: UDYAM_OGD_SOURCE_URL,
    license: UDYAM_OGD_LICENSE,
    updated_at: '2026-04-20',
    methodology_note:
      'Statistical aggregate slot reconciled to official LGD code. Numeric counts intentionally left null until official data.gov.in Udyam district export is imported — zero estimated or fabricated numbers.',
  }));

/**
 * Official OGD Udyam CSV ingestion parser (maps district names or LGD codes via canonical normalizer).
 * Never mutates verified company records.
 */
export function parseOfficialUdyamCsv(
  csvText: string,
  reportingPeriod: string
): {
  updatedRecords: DistrictUdyamAggregateRecord[];
  unmatchedRows: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { updatedRecords: [], unmatchedRows: [] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxOf = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const distIdx = idxOf(['district', 'lgd']);
  const mfgIdx = idxOf(['manufacturing', 'mfg']);
  const srvIdx = idxOf(['service']);
  const microIdx = idxOf(['micro']);
  const smallIdx = idxOf(['small']);
  const mediumIdx = idxOf(['medium']);
  const totalIdx = idxOf(['total']);

  const parseIntOrNull = (val: string | undefined): number | null => {
    if (!val) return null;
    const n = Number(val.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  };

  const updatedRecords: DistrictUdyamAggregateRecord[] = [];
  const unmatchedRows: string[] = [];
  const nowIso = new Date().toISOString().slice(0, 10);

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const rawDist = distIdx >= 0 ? cols[distIdx] : '';
    const matched = normalizeMaharashtraDistrictName(rawDist);
    if (!matched) {
      unmatchedRows.push(rawDist || `row-${i + 1}`);
      continue;
    }

    const micro = microIdx >= 0 ? parseIntOrNull(cols[microIdx]) : null;
    const small = smallIdx >= 0 ? parseIntOrNull(cols[smallIdx]) : null;
    const medium = mediumIdx >= 0 ? parseIntOrNull(cols[mediumIdx]) : null;
    const manufacturing = mfgIdx >= 0 ? parseIntOrNull(cols[mfgIdx]) : null;
    const services = srvIdx >= 0 ? parseIntOrNull(cols[srvIdx]) : null;
    const explicitTotal = totalIdx >= 0 ? parseIntOrNull(cols[totalIdx]) : null;
    const derivedTotal =
      explicitTotal ??
      (micro !== null && small !== null && medium !== null ? micro + small + medium : null);

    updatedRecords.push({
      district_id: matched.district_id,
      lgd_district_code: matched.lgd_district_code,
      district_name: matched.district_name,
      state: 'Maharashtra',
      reporting_period: reportingPeriod,
      data_status: 'official_ogd_imported',
      manufacturing_msmes: manufacturing,
      services_msmes: services,
      total_registered_msmes: derivedTotal,
      enterprise_categories: { micro, small, medium },
      source_name: UDYAM_OGD_SOURCE_NAME,
      source_url: UDYAM_OGD_SOURCE_URL,
      license: UDYAM_OGD_LICENSE,
      updated_at: nowIso,
      methodology_note:
        'Imported from official OGD Platform India Udyam dataset. Macro statistical aggregate only — not a verified company directory.',
    });
  }

  return { updatedRecords, unmatchedRows };
}
