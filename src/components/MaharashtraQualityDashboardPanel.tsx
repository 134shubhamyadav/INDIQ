import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  ExternalLink,
  Factory,
  FileSpreadsheet,
  Filter,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { CompanyCorrectionAuditSummary } from '../data/companyCorrectionAuditTrail';
import type {
  DistrictQualityMetrics,
  DistrictUdyamAggregateRecord,
  MaharashtraQualitySummary,
  MidcAreaClassification,
  MidcIndustrialAreaRecord,
} from '../types/maharashtraDb';

const CONFIDENCE_TIER_STYLE: Record<
  DistrictQualityMetrics['verification_confidence_tier'],
  { label: string; cls: string }
> = {
  high: {
    label: 'High (L4+ & Geocoded)',
    cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  moderate: {
    label: 'Moderate (Direct Contact)',
    cls: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  preliminary: {
    label: 'Preliminary (L1–L3 Public)',
    cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  unverified: {
    label: 'Unverified',
    cls: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
  },
};

const MIDC_CLASSIFICATION_LABELS: Record<MidcAreaClassification, string> = {
  midc_industrial_area: 'MIDC Industrial Area',
  additional_midc_industrial_area: 'Additional MIDC Area',
  growth_centre: 'MIDC Growth Centre',
  private_industrial_estate: 'Private Industrial Estate',
  sez: 'SEZ / Special Economic Zone',
  industrial_park: 'Industrial / IT / Sector Park',
  proposed_industrial_development: 'Proposed Development',
};

interface QualityPanelProps {
  mode: 'quality' | 'midc' | 'udyam';
  qualitySummary: MaharashtraQualitySummary | null;
  correctionAudit: CompanyCorrectionAuditSummary | null;
  midcAreas: MidcIndustrialAreaRecord[];
  udyamAggregates: DistrictUdyamAggregateRecord[];
  canMutate: boolean;
  onSelectDistrict: (districtId: string) => void;
  onImportUdyamCsv?: (csvText: string, reportingPeriod: string) => Promise<void>;
  loading: boolean;
}

export function MaharashtraQualityDashboardPanel({
  mode,
  qualitySummary,
  correctionAudit,
  midcAreas,
  udyamAggregates,
  canMutate,
  onSelectDistrict,
  onImportUdyamCsv,
  loading,
}: QualityPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [midcClassFilter, setMidcClassFilter] = useState<string>('All');
  const [udyamCsv, setUdyamCsv] = useState('');
  const [udyamPeriod, setUdyamPeriod] = useState('FY 2025-26 Official OGD');
  const [importingUdyam, setImportingUdyam] = useState(false);

  const divisions = useMemo(() => {
    if (!qualitySummary) return ['All'];
    return ['All', ...Array.from(new Set(qualitySummary.districts.map((d) => d.division))).sort()];
  }, [qualitySummary]);

  const filteredQualityDistricts = useMemo(() => {
    if (!qualitySummary) return [];
    const q = searchQuery.trim().toLowerCase();
    return qualitySummary.districts.filter((d) => {
      if (divisionFilter !== 'All' && d.division !== divisionFilter) return false;
      if (!q) return true;
      return (
        d.district_name.toLowerCase().includes(q) ||
        d.marathi_name.toLowerCase().includes(q) ||
        String(d.lgd_district_code).includes(q) ||
        d.aliases.some((a) => a.toLowerCase().includes(q)) ||
        d.division.toLowerCase().includes(q)
      );
    });
  }, [qualitySummary, divisionFilter, searchQuery]);

  const filteredMidcAreas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return midcAreas.filter((m) => {
      if (midcClassFilter !== 'All' && m.area_classification !== midcClassFilter) return false;
      if (!q) return true;
      return (
        m.official_midc_name.toLowerCase().includes(q) ||
        m.district_name.toLowerCase().includes(q) ||
        (m.taluka ?? '').toLowerCase().includes(q) ||
        String(m.lgd_district_code).includes(q)
      );
    });
  }, [midcAreas, midcClassFilter, searchQuery]);

  const filteredUdyam = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return udyamAggregates.filter((u) => {
      if (!q) return true;
      return (
        u.district_name.toLowerCase().includes(q) ||
        String(u.lgd_district_code).includes(q) ||
        u.district_id.toLowerCase().includes(q)
      );
    });
  }, [udyamAggregates, searchQuery]);

  if (loading) {
    return (
      <div className="p-10 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex items-center justify-center gap-3 text-xs text-zinc-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#09090B] dark:text-[#B8F34A]" />
        Loading Maharashtra 36-District Reconciliation & Quality Audit...
      </div>
    );
  }

  if (mode === 'quality' && qualitySummary) {
    const q = qualitySummary;
    return (
      <div className="space-y-5">
        {/* Explicit Separation Banner: Research Progress vs Verification Confidence */}
        <div className="p-4 rounded-xl bg-[#09090B] text-[#F4F4F2] border border-zinc-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <ShieldAlert className="w-4 h-4 text-[#B8F34A]" />
              <span>Research Progress vs. Verification Confidence (Strict Separation Policy)</span>
            </div>
            <span className="font-mono text-[11px] text-zinc-400">
              Audit Date: {correctionAudit?.audit_date ?? '2026-04-20'} · LGD State Code 27
            </span>
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            <strong>{q.districts_research_completed}/36 districts</strong> have completed their initial public-research pass,
            while <strong>{q.districts_with_unresolved_verification}/36 districts</strong> remain at{' '}
            <span className="font-mono text-amber-300">Preliminary</span> verification confidence because{' '}
            <span className="font-mono">{q.total_geocoded_companies}/{q.total_companies}</span> companies have verified coordinates,{' '}
            <span className="font-mono">{q.total_with_direct_contact}/{q.total_companies}</span> have verified direct public email/phone (distinct from{' '}
            <span className="font-mono">{q.total_website_only_unverified_contact}</span> website-only records), and{' '}
            <span className="font-mono">{q.total_operating_status_unknown}/{q.total_companies}</span> hold{' '}
            <span className="font-mono">operating_status = Unknown</span> until Level 4 direct confirmation.
          </p>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              label: 'LGD Districts Reconciled',
              value: `${q.districts_reconciled} / ${q.districts_total}`,
              sub: 'LGD 466–500 + 665',
            },
            {
              label: 'Direct Public Contacts',
              value: `${q.total_with_direct_contact} / ${q.total_companies}`,
              sub: `${q.total_website_only_unverified_contact} website-only`,
            },
            {
              label: 'Official Website Evidence',
              value: `${q.total_with_official_website} / ${q.total_companies}`,
              sub: 'URL present (≠ verified contact)',
            },
            {
              label: 'Address + MH PIN Complete',
              value: `${q.total_address_complete} / ${q.total_companies}`,
              sub: `${q.total_companies - q.total_address_complete} flagged review`,
            },
            {
              label: 'Verified Coordinates',
              value: `${q.total_geocoded_companies} / ${q.total_companies}`,
              sub: 'Never fabricated',
            },
            {
              label: 'Udyam OGD Imported',
              value: `${q.udyam_official_imported_districts} / 36`,
              sub: `${q.total_midc_registry_entries} MIDC areas listed`,
            },
          ].map((card) => (
            <div
              key={card.label}
              className="p-3.5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800"
            >
              <div className="text-[10px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                {card.label}
              </div>
              <div className="font-mono text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1 tabular-nums">
                {card.value}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5 truncate">{card.sub}</div>
            </div>
          ))}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search district, Marathi name, former alias (Aurangabad, Ahmednagar, Osmanabad), or LGD code..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-zinc-400" />
            <select
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 text-xs"
            >
              {divisions.map((div) => (
                <option key={div} value={div}>
                  Division: {div}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 36-District Quality Matrix Table */}
        <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-50 dark:bg-[#09090B] border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-500">
                  <th className="py-2.5 px-3">LGD · District</th>
                  <th className="py-2.5 px-3">Research vs. Confidence</th>
                  <th className="py-2.5 px-3 text-right">MIDC Areas</th>
                  <th className="py-2.5 px-3 text-right">Companies</th>
                  <th className="py-2.5 px-3 text-right">Website / Direct</th>
                  <th className="py-2.5 px-3 text-right">PIN Valid</th>
                  <th className="py-2.5 px-3 text-right">Geocoded</th>
                  <th className="py-2.5 px-3">Levels (L1–L6)</th>
                  <th className="py-2.5 px-3">Observed Batch</th>
                  <th className="py-2.5 px-3">Open Gaps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredQualityDistricts.map((row) => {
                  const conf = CONFIDENCE_TIER_STYLE[row.verification_confidence_tier];
                  return (
                    <tr
                      key={row.district_id}
                      onClick={() => onSelectDistrict(row.district_id)}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 align-top">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            {row.lgd_district_code}
                          </span>
                          <span className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                            {row.district_name}
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-500 mt-0.5">
                          {row.marathi_name} · {row.division}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                            Research: {row.research_status}
                          </span>
                          <span
                            className={`inline-flex w-fit text-[10px] font-semibold px-1.5 py-0.5 rounded border ${conf.cls}`}
                          >
                            {conf.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums align-top">
                        <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                          {row.industrial_areas_registered}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          GIS ID: {row.midc_official_id_verified_count}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums align-top">
                        <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                          {row.company_records_count}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          Dup Q: {row.duplicate_queue_count}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums align-top">
                        <div>
                          Web: <span className="font-semibold">{row.official_website_evidence_count}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          Direct: {row.direct_contact_evidence_count}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums align-top">
                        <span
                          className={
                            row.valid_pincode_count < row.company_records_count
                              ? 'text-amber-600 dark:text-amber-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          }
                        >
                          {row.valid_pincode_count}/{row.company_records_count}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums align-top text-zinc-500">
                        {row.geocoded_company_count}/{row.company_records_count}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px] align-top whitespace-nowrap">
                        L1:{row.verification_levels[1]} L2:{row.verification_levels[2]} L3:
                        {row.verification_levels[3]}
                        <div className="text-zinc-400">
                          L4:{row.verification_levels[4]} L5:{row.verification_levels[5]} L6:
                          {row.verification_levels[6]}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px] text-zinc-500 align-top whitespace-nowrap">
                        {row.newest_observed_at ?? '—'}
                      </td>
                      <td className="py-2.5 px-3 align-top max-w-[240px]">
                        <div className="text-[10px] text-zinc-600 dark:text-zinc-400 line-clamp-2">
                          {row.research_gaps.slice(0, 2).join(' · ')}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Reconciliation Audit Trail */}
        {correctionAudit && (
          <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#B8F34A]" />
                <h3 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  INDIQ 2.0 Verification Reconciliation Audit Log ({correctionAudit.audit_date})
                </h3>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                {correctionAudit.totals.audited_companies} companies audited ·{' '}
                {correctionAudit.totals.operating_status_reclassified_to_unknown} status reset to Unknown ·{' '}
                {correctionAudit.totals.contact_reclassified_website_only} reclassified website-only
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {correctionAudit.rules_applied.map((rule) => (
                <div
                  key={rule.rule_id}
                  className="p-3.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-1"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-[#09090B] dark:text-[#B8F34A]">{rule.rule_id}</span>
                    <span className="text-zinc-400">{rule.field}</span>
                  </div>
                  <div className="text-zinc-500 line-through text-[11px]">
                    {rule.previous_assumption}
                  </div>
                  <div className="text-[#09090B] dark:text-[#F4F4F2] font-medium text-[11px]">
                    {rule.corrected_policy}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'midc') {
    const classCounts = new Map<MidcAreaClassification, number>();
    for (const area of midcAreas) {
      classCounts.set(area.area_classification, (classCounts.get(area.area_classification) ?? 0) + 1);
    }

    return (
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 text-xs space-y-1">
          <div className="font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
            <Factory className="w-4 h-4" />
            Separate MIDC & Industrial-Area Registry ({midcAreas.length} entries across all 36 LGD districts)
          </div>
          <p className="text-zinc-700 dark:text-zinc-300">
            Strictly distinguishes MIDC Industrial Areas, Additional MIDCs, Growth Centres, Private Industrial Estates, SEZs, Sector Parks, and Proposed Developments.
            Official <span className="font-mono">midc_area_id</span> and <span className="font-mono">coordinates / boundary_geometry</span> remain{' '}
            <span className="font-mono">null</span> until reconciled against an official <span className="font-mono">gis.midcindia.org</span> GIS export—zero fake IDs or coordinates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search MIDC name, district, taluka, or LGD code..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 text-xs"
            />
          </div>
          <select
            value={midcClassFilter}
            onChange={(e) => setMidcClassFilter(e.target.value)}
            className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 text-xs"
          >
            <option value="All">All Classifications ({midcAreas.length})</option>
            {(Object.keys(MIDC_CLASSIFICATION_LABELS) as MidcAreaClassification[]).map((cls) => (
              <option key={cls} value={cls}>
                {MIDC_CLASSIFICATION_LABELS[cls]} ({classCounts.get(cls) ?? 0})
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-zinc-50 dark:bg-[#09090B] border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-500">
                <tr>
                  <th className="py-2.5 px-3">Official Area Name</th>
                  <th className="py-2.5 px-3">District (LGD)</th>
                  <th className="py-2.5 px-3">Classification</th>
                  <th className="py-2.5 px-3">MIDC GIS ID</th>
                  <th className="py-2.5 px-3">Coordinates</th>
                  <th className="py-2.5 px-3">Status / Confidence</th>
                  <th className="py-2.5 px-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredMidcAreas.map((area) => (
                  <tr key={area.registry_id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        {area.official_midc_name}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        Taluka: {area.taluka ?? 'Pending taluka reconciliation'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-medium">{area.district_name}</span>{' '}
                      <span className="font-mono text-[10px] text-zinc-400">
                        (LGD {area.lgd_district_code})
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        {MIDC_CLASSIFICATION_LABELS[area.area_classification]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-zinc-500">
                      {area.midc_area_id ?? 'null (pending GIS)'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-zinc-500">
                      {area.coordinates
                        ? `${area.coordinates.lat}, ${area.coordinates.lng}`
                        : 'null (pending GIS)'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px]">
                      <div>{area.operational_status}</div>
                      <div className="text-zinc-400">conf: {area.confidence}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <a
                        href={area.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#09090B] dark:text-[#B8F34A] hover:underline font-medium"
                      >
                        MIDC Portal
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // mode === 'udyam'
  const importedCount = udyamAggregates.filter((u) => u.data_status === 'official_ogd_imported').length;

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-zinc-900 dark:bg-[#09090B] text-white border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="space-y-1">
          <div className="font-semibold flex items-center gap-2 text-sm">
            <Database className="w-4 h-4 text-[#B8F34A]" />
            District-Level Udyam / MSME Aggregate Dataset (data.gov.in · GODL-India)
          </div>
          <p className="text-zinc-300">
            Strictly separated from company-level records. Currently{' '}
            <span className="font-mono text-amber-300">{importedCount}/36 districts</span> have official OGD CSV aggregates imported;
            unimported districts explicitly store <span className="font-mono">null</span> rather than fabricated MSME counts.
          </p>
        </div>
        <a
          href="https://data.gov.in/catalog/udyam-registration-msme-registration"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold shrink-0"
        >
          Open Official data.gov.in Catalog
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {canMutate && onImportUdyamCsv && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
          <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
            Admin: Import Official data.gov.in Udyam District CSV
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={udyamPeriod}
              onChange={(e) => setUdyamPeriod(e.target.value)}
              placeholder="Reporting period (e.g. FY 2025-26)"
              className="px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
            />
            <div className="sm:col-span-2 text-[11px] text-zinc-500 flex items-center">
              Expected headers: district, total_registered, micro, small, medium, manufacturing, services
            </div>
          </div>
          <textarea
            rows={4}
            value={udyamCsv}
            onChange={(e) => setUdyamCsv(e.target.value)}
            placeholder="Paste official Maharashtra district Udyam CSV rows from data.gov.in..."
            className="w-full p-2.5 rounded-lg font-mono text-[11px] bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
          />
          <button
            type="button"
            disabled={importingUdyam || !udyamCsv.trim()}
            onClick={async () => {
              setImportingUdyam(true);
              try {
                await onImportUdyamCsv(udyamCsv, udyamPeriod);
                setUdyamCsv('');
              } finally {
                setImportingUdyam(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold disabled:opacity-50 cursor-pointer"
          >
            {importingUdyam ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            Import Official OGD Aggregates
          </button>
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter district or LGD code..."
          className="w-full pl-8 pr-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 text-xs"
        />
      </div>

      <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-zinc-50 dark:bg-[#09090B] border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-500">
              <tr>
                <th className="py-2.5 px-3">LGD · District</th>
                <th className="py-2.5 px-3">Data Status</th>
                <th className="py-2.5 px-3 text-right">Total MSMEs</th>
                <th className="py-2.5 px-3 text-right">Micro / Small / Medium</th>
                <th className="py-2.5 px-3 text-right">Mfg / Services</th>
                <th className="py-2.5 px-3">Period & Attribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filteredUdyam.map((u) => (
                <tr key={u.district_id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                  <td className="py-2.5 px-3 font-medium text-[#09090B] dark:text-[#F4F4F2]">
                    <span className="font-mono text-[10px] text-zinc-400 mr-1.5">
                      {u.lgd_district_code}
                    </span>
                    {u.district_name}
                  </td>
                  <td className="py-2.5 px-3">
                    {u.data_status === 'official_ogd_imported' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        Official OGD Imported
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="w-3 h-3" />
                        Pending OGD CSV Import
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {u.total_registered_msmes !== null
                      ? u.total_registered_msmes.toLocaleString('en-IN')
                      : 'null'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-500">
                    {u.enterprise_categories.micro ?? 'null'} / {u.enterprise_categories.small ?? 'null'} /{' '}
                    {u.enterprise_categories.medium ?? 'null'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-500">
                    {u.manufacturing_msmes ?? 'null'} / {u.services_msmes ?? 'null'}
                  </td>
                  <td className="py-2.5 px-3 text-[10px] text-zinc-500">
                    {u.reporting_period} · GODL-India
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Keep unused icon imports clean if removed later
export const _QUALITY_PANEL_ICONS = { Building2, MapPin };
