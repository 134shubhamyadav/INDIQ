import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  GitMerge,
  Globe,
  Loader2,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { auth } from '../lib/firebase';
import {
  logDistrictImportJobToFirestore,
  syncDistrictProgressToFirestore,
  syncDuplicateDecisionToFirestore,
  syncIndustrialCompanyToFirestore,
} from '../lib/firestoreService';
import type { CompanyCorrectionAuditSummary } from '../data/companyCorrectionAuditTrail';
import type {
  DistrictCompletionReport,
  DistrictImportJob,
  DistrictResearchProgress,
  DistrictResearchStatus,
  DistrictUdyamAggregateRecord,
  DuplicateReviewItem,
  IndustrialCompanyRecord,
  IndustrialVerificationLevel,
  MaharashtraDatabaseOverview,
  MaharashtraDistrictMaster,
  MaharashtraQualitySummary,
  MidcIndustrialAreaRecord,
} from '../types/maharashtraDb';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { INDUSTRIAL_VERIFICATION_LABELS } from '../types/maharashtraDb';
import { DataTable } from './DataTable';
import { MaharashtraQualityDashboardPanel } from './MaharashtraQualityDashboardPanel';

interface DistrictWithProgress extends MaharashtraDistrictMaster {
  progress: DistrictResearchProgress | null;
}

interface OverviewApiResponse {
  overview: MaharashtraDatabaseOverview;
  districts: DistrictWithProgress[];
  importJobs: DistrictImportJob[];
  duplicateQueue: DuplicateReviewItem[];
}

interface DistrictDetailApiResponse {
  district: MaharashtraDistrictMaster;
  progress: DistrictResearchProgress | null;
  companies: IndustrialCompanyRecord[];
  duplicates: DuplicateReviewItem[];
  importJobs: DistrictImportJob[];
  completionReport: DistrictCompletionReport | null;
}

const STATUS_BADGE: Record<DistrictResearchStatus, { label: string; cls: string }> = {
  completed: {
    label: 'Completed',
    cls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
  },
  in_progress: {
    label: 'In Progress',
    cls: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800',
  },
  paused: {
    label: 'Paused',
    cls: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  },
  needs_reverification: {
    label: 'Needs Re-Verify',
    cls: 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800',
  },
  pending: {
    label: 'Pending',
    cls: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800/60 border-zinc-200 dark:border-zinc-700',
  },
};

const SAMPLE_CSV_TEMPLATE = `company_name,city,industrial_area,MIDC_name,full_address,pincode,website,enterprise_size,business_category,industry_sector,manufacturing_or_trading,source_name,source_url,verification_level
"Example Precision Gears Pvt Ltd",Pimpri-Chinchwad,Bhosari MIDC,Pimpri-Chinchwad / Bhosari MIDC,"Plot No. A-10, Sector 7, Bhosari MIDC, Pune - 411026",411026,https://www.midcindia.org,Small,Gearboxes & Drives,Power Transmission,Manufacturer,MIDC Official Portal,https://www.midcindia.org,2`;

export function DistrictIntelligenceDashboard({
  readOnlyPublic = false,
  initialDistrictId,
}: {
  readOnlyPublic?: boolean;
  initialDistrictId?: string;
}) {
  const { isAdmin, user, notify } = useIndiq();
  const canMutate = isAdmin && !readOnlyPublic;

  const [loading, setLoading] = useState(true);
  const [overviewData, setOverviewData] = useState<OverviewApiResponse | null>(null);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(initialDistrictId || 'mh-ahilyanagar');
  const [detailData, setDetailData] = useState<DistrictDetailApiResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    if (initialDistrictId) {
      setSelectedDistrictId(initialDistrictId);
    }
  }, [initialDistrictId]);

  const [workspaceTab, setWorkspaceTab] = useState<'explorer' | 'quality' | 'midc' | 'udyam'>('explorer');
  const [qualitySummary, setQualitySummary] = useState<MaharashtraQualitySummary | null>(null);
  const [correctionAudit, setCorrectionAudit] = useState<CompanyCorrectionAuditSummary | null>(null);
  const [midcAreas, setMidcAreas] = useState<MidcIndustrialAreaRecord[]>([]);
  const [udyamAggregates, setUdyamAggregates] = useState<DistrictUdyamAggregateRecord[]>([]);
  const [loadingQuality, setLoadingQuality] = useState(false);

  const [phaseFilter, setPhaseFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [districtSearch, setDistrictSearch] = useState('');
  const [companySearch, setCompanySearch] = useState('');
  const [companyViewMode, setCompanyViewMode] = useState<'table' | 'cards'>('table');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sizeFilter, setSizeFilter] = useState('All');
  const [detailSubTab, setDetailSubTab] = useState<'companies' | 'report' | 'duplicates' | 'import'>('companies');

  const [inspectCompany, setInspectCompany] = useState<IndustrialCompanyRecord | null>(null);
  const [reverifyLevel, setReverifyLevel] = useState<IndustrialVerificationLevel>(3);
  const [reverifyNotes, setReverifyNotes] = useState('');
  const [savingAction, setSavingAction] = useState<string | null>(null);

  const [csvText, setCsvText] = useState('');
  const [csvSourceLabel, setCsvSourceLabel] = useState('Admin Verified District CSV Batch');
  const [importFeedback, setImportFeedback] = useState<{
    summary: string;
    warnings: string[];
  } | null>(null);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      } catch {
        // Fallback without token
      }
    }
    return headers;
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/maharashtra-db/overview');
      if (!res.ok) throw new Error('Failed to load Maharashtra 36-district overview.');
      const data = (await res.json()) as OverviewApiResponse;
      setOverviewData(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to fetch district database.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const loadDistrictDetail = useCallback(
    async (districtId: string) => {
      setLoadingDetail(true);
      try {
        const res = await fetch(`/api/maharashtra-db/districts/${encodeURIComponent(districtId)}`);
        if (!res.ok) throw new Error('Failed to load district details.');
        const data = (await res.json()) as DistrictDetailApiResponse;
        setDetailData(data);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to load district details.', 'error');
      } finally {
        setLoadingDetail(false);
      }
    },
    [notify]
  );

  const loadQualityAndRegistries = useCallback(async () => {
    setLoadingQuality(true);
    try {
      const [qRes, mRes, uRes] = await Promise.all([
        fetch('/api/maharashtra-db/quality'),
        fetch('/api/maharashtra-db/midc-registry'),
        fetch('/api/maharashtra-db/udyam-aggregates'),
      ]);
      if (qRes.ok) {
        const qData = (await qRes.json()) as {
          quality: MaharashtraQualitySummary;
          correctionAudit: CompanyCorrectionAuditSummary;
        };
        setQualitySummary(qData.quality);
        setCorrectionAudit(qData.correctionAudit);
      }
      if (mRes.ok) {
        const mData = (await mRes.json()) as { areas: MidcIndustrialAreaRecord[] };
        setMidcAreas(mData.areas);
      }
      if (uRes.ok) {
        const uData = (await uRes.json()) as { aggregates: DistrictUdyamAggregateRecord[] };
        setUdyamAggregates(uData.aggregates);
      }
    } catch {
      // Non-blocking secondary load
    } finally {
      setLoadingQuality(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
    void loadQualityAndRegistries();
  }, [loadOverview, loadQualityAndRegistries]);

  useEffect(() => {
    if (selectedDistrictId) {
      void loadDistrictDetail(selectedDistrictId);
    }
  }, [selectedDistrictId, loadDistrictDetail]);

  const handleImportUdyamCsv = useCallback(
    async (csvText: string, reportingPeriod: string) => {
      if (!canMutate) return;
      const headers = await getAuthHeaders();
      const res = await fetch('/api/maharashtra-db/udyam-aggregates/import-csv', {
        method: 'POST',
        headers,
        body: JSON.stringify({ csvText, reportingPeriod }),
      });
      const body = (await res.json()) as { error?: string; importedDistricts?: number };
      if (!res.ok) {
        notify(body.error || 'Udyam CSV import failed.', 'error');
        return;
      }
      notify(`Imported official Udyam aggregates for ${body.importedDistricts ?? 0} districts.`, 'success');
      await loadQualityAndRegistries();
    },
    [canMutate, getAuthHeaders, loadQualityAndRegistries, notify]
  );

  const filteredDistricts = useMemo(() => {
    if (!overviewData) return [];
    const q = districtSearch.trim().toLowerCase();
    return overviewData.districts
      .filter((d) => {
        if (phaseFilter !== 'all' && String(d.phase) !== phaseFilter) return false;
        if (
          q &&
          !d.district_name.toLowerCase().includes(q) &&
          !(d.former_or_alt_name ?? '').toLowerCase().includes(q) &&
          !d.division.toLowerCase().includes(q) &&
          !d.major_midc_zones.some((z) => z.toLowerCase().includes(q))
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.district_name.localeCompare(b.district_name));
  }, [overviewData, phaseFilter, districtSearch]);

  const districtCategories = useMemo(() => {
    if (!detailData) return ['All'];
    const set = new Set(detailData.companies.map((c) => c.business_category));
    return ['All', ...Array.from(set).sort()];
  }, [detailData]);

  const filteredCompanies = useMemo(() => {
    if (!detailData) return [];
    const q = companySearch.trim().toLowerCase();
    return detailData.companies.filter((c) => {
      if (categoryFilter !== 'All' && c.business_category !== categoryFilter) return false;
      if (sizeFilter !== 'All' && c.enterprise_size !== sizeFilter) return false;
      if (!q) return true;
      return (
        c.company_name.toLowerCase().includes(q) ||
        (c.brand_name ?? '').toLowerCase().includes(q) ||
        c.full_address.toLowerCase().includes(q) ||
        (c.industrial_area ?? '').toLowerCase().includes(q) ||
        (c.MIDC_name ?? '').toLowerCase().includes(q) ||
        c.business_category.toLowerCase().includes(q) ||
        c.manufactured_products.some((p) => p.toLowerCase().includes(q)) ||
        c.spare_parts_categories.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [detailData, companySearch, categoryFilter, sizeFilter]);

  const handleUpdateDistrictStatus = async (
    district: DistrictWithProgress,
    nextStatus: DistrictResearchStatus
  ) => {
    if (!canMutate) return;
    setSavingAction(`status-${district.district_id}`);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/maharashtra-db/districts/${encodeURIComponent(district.district_id)}/status`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ status: nextStatus, actorEmail: user?.email ?? undefined }),
        }
      );
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Failed to update district status.');
      }
      const { progress } = (await res.json()) as { progress: DistrictResearchProgress };

      // Persist checkpoint to Firestore when authenticated as Admin
      if (isAdmin && user) {
        try {
          await syncDistrictProgressToFirestore({
            districtId: progress.district_id,
            districtName: progress.district_name,
            sequenceOrder: progress.sequence_order,
            phase: progress.phase,
            status: progress.status,
            companiesImported: progress.companies_imported,
            duplicatesDetected: progress.duplicates_detected,
            outOfDistrictRejected: progress.out_of_district_rejected,
            checkpointVersion: progress.checkpoint_version,
            nextDistrictId: progress.next_recommended_district_id,
          });
        } catch {
          // Non-blocking Firestore sync warning
        }
      }

      notify(`${district.district_name} status updated to "${STATUS_BADGE[nextStatus].label}".`, 'success');
      await Promise.all([loadOverview(), loadDistrictDetail(selectedDistrictId)]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed.', 'error');
    } finally {
      setSavingAction(null);
    }
  };

  const handleCsvImport = async () => {
    if (!canMutate || !csvText.trim()) return;
    setSavingAction('csv-import');
    setImportFeedback(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/maharashtra-db/import-csv', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          districtId: selectedDistrictId,
          csvText,
          sourceLabel: csvSourceLabel,
          triggeredBy: user?.email ?? 'INDIQ Admin',
        }),
      });
      const body = (await res.json()) as {
        error?: string;
        job?: DistrictImportJob;
        parseErrors?: string[];
        rejectedReasons?: string[];
      };
      if (!res.ok || !body.job) {
        throw new Error(body.error || 'CSV import failed validation.');
      }

      if (isAdmin && user) {
        try {
          await logDistrictImportJobToFirestore({
            jobId: body.job.job_id,
            districtId: body.job.district_id,
            sourceLabel: body.job.source_label,
            totalRows: body.job.total_rows,
            insertedCount: body.job.inserted_count,
            updatedCount: body.job.updated_count,
            duplicateFlaggedCount: body.job.duplicate_flagged_count,
            rejectedCount: body.job.rejected_count,
            status: body.job.status,
          });
        } catch {
          // Non-blocking Firestore audit sync
        }
      }

      setImportFeedback({
        summary: `Job ${body.job.job_id}: Inserted ${body.job.inserted_count}, Updated ${body.job.updated_count}, Duplicates Flagged ${body.job.duplicate_flagged_count}, Rejected ${body.job.rejected_count}.`,
        warnings: [...(body.parseErrors ?? []), ...(body.rejectedReasons ?? [])],
      });
      notify('Idempotent district CSV import completed.', 'success');
      setCsvText('');
      await Promise.all([loadOverview(), loadDistrictDetail(selectedDistrictId)]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV import failed.', 'error');
    } finally {
      setSavingAction(null);
    }
  };

  const handleResolveDuplicate = async (
    item: DuplicateReviewItem,
    decision: 'kept_separate' | 'marked_subsidiary' | 'merged'
  ) => {
    if (!canMutate) return;
    setSavingAction(`dup-${item.id}`);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/maharashtra-db/duplicates/${encodeURIComponent(item.id)}/resolve`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            status: decision,
            reviewNotes: `Admin reviewed and marked as ${decision.replace('_', ' ')} on ${new Date().toISOString().slice(0, 10)}.`,
            reviewedBy: user?.email ?? 'INDIQ Admin',
          }),
        }
      );
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Failed to update duplicate item.');
      }

      if (isAdmin && user) {
        try {
          await syncDuplicateDecisionToFirestore({
            itemId: item.id,
            districtId: item.district_id,
            primaryCompanyId: item.primary_company_id,
            candidateCompanyName: item.candidate_company_name,
            matchReason: item.match_reason,
            similarityScore: item.similarity_score,
            status: decision,
            reviewNotes: `Admin marked as ${decision}.`,
          });
        } catch {
          // Non-blocking Firestore sync
        }
      }

      notify(`Duplicate candidate marked as "${decision.replace('_', ' ')}".`, 'success');
      await Promise.all([loadOverview(), loadDistrictDetail(selectedDistrictId)]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Duplicate action failed.', 'error');
    } finally {
      setSavingAction(null);
    }
  };

  const handleSaveCompanyVerification = async () => {
    if (!canMutate || !inspectCompany) return;
    setSavingAction(`ver-${inspectCompany.company_id}`);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/maharashtra-db/companies/${encodeURIComponent(inspectCompany.company_id)}/reverify`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            verificationLevel: reverifyLevel,
            evidenceNotes: reverifyNotes || inspectCompany.evidence_notes,
          }),
        }
      );
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Verification update failed.');
      }
      const { company } = (await res.json()) as { company: IndustrialCompanyRecord };

      if (isAdmin && user) {
        try {
          await syncIndustrialCompanyToFirestore({
            companyId: company.company_id,
            districtId: company.district_id,
            district: company.district,
            companyName: company.company_name,
            city: company.city,
            fullAddress: company.full_address,
            pincode: company.pincode,
            website: company.website,
            enterpriseSize: company.enterprise_size,
            businessCategory: company.business_category,
            manufacturingOrTrading: company.manufacturing_or_trading,
            stockAvailability: company.stock_availability,
            verificationLevel: company.verification_level,
            confidenceScore: company.confidence_score,
            sourceName: company.source_name,
            sourceUrl: company.source_url,
            evidenceNotes: company.evidence_notes,
          });
        } catch {
          // Non-blocking Firestore sync
        }
      }

      setInspectCompany(company);
      notify(`Updated ${company.company_name} to Level ${company.verification_level}.`, 'success');
      await Promise.all([loadOverview(), loadDistrictDetail(selectedDistrictId)]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification update failed.', 'error');
    } finally {
      setSavingAction(null);
    }
  };

  if (loading || !overviewData) {
    return (
      <div className="p-10 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex items-center justify-center gap-3 text-sm text-zinc-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#09090B] dark:text-[#B8F34A]" />
        Loading Maharashtra 36-District Industrial Intelligence Database...
      </div>
    );
  }

  const ov = overviewData.overview;

  return (
    <div className="space-y-6">
      {/* Header & Resumable Checkpoint Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#09090B] dark:text-[#B8F34A] font-semibold">
            INDIQ · Real Verified Data Layer (Isolated from DEMO Listings)
          </div>
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
            Maharashtra 36-District Industrial Intelligence Database
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-3xl">
            One-district-at-a-time verified industrial registry adhering to strict zero-fabrication rules:
            verified addresses, public provenance URLs, null unverified coordinates/contacts, and unconfirmed stock until supplier onboarding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/maharashtra-db/districts/all/export?format=csv"
            download
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#111317] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            Export All CSV
          </a>
          <a
            href="/api/maharashtra-db/districts/all/export?format=json"
            download
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold hover:opacity-95"
          >
            <Download className="w-3.5 h-3.5" />
            Export All JSON
          </a>
        </div>
      </div>

      {/* Resumable Checkpoint Status Strip */}
      <div className="p-4 rounded-xl bg-zinc-900 dark:bg-[#09090B] text-white border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-0.5">
            <div className="font-semibold text-sm">
              Resumable Checkpoint Active · Completed: #{ov.districts_researched} {ov.active_checkpoint.last_completed_district} ({ov.districts_researched}/{ov.total_districts} Districts)
            </div>
            <div className="text-zinc-300 font-mono text-[11px]">
              {ov.active_checkpoint.next_district_name
                ? `Next Queued District: #${ov.districts_researched + 1} ${ov.active_checkpoint.next_district_name}`
                : 'All 36 Maharashtra Districts Completed · Ready for Geocoding & Phase 2 Enrichment'}{' '}
              · Last Verified: {ov.last_research_date} · Strict One-District-At-A-Time Policy Enforced
            </div>
          </div>
        </div>
        {!canMutate && (
          <div className="text-[11px] font-mono text-amber-300 shrink-0">
            Read-Only Inspection Mode (Admin Sign-In Required for Edits/Imports)
          </div>
        )}
      </div>

      {/* Section 9 Mandatory KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Districts', value: ov.total_districts, sub: `${ov.districts_researched} completed · ${ov.districts_pending} pending` },
          { label: 'Companies Discovered', value: ov.total_companies_discovered, sub: `${ov.districts_imported} ${ov.districts_imported === 1 ? 'district' : 'districts'} imported` },
          { label: 'Website / Record Verified (L3+)', value: ov.total_website_or_record_verified, sub: `${ov.total_corroborated_or_higher} corroborated (L2+)` },
          { label: 'Business / Supplier Verified', value: `${ov.total_business_verified} / ${ov.total_supplier_verified}`, sub: `L6 Live Stock: ${ov.total_inventory_verified}` },
          { label: 'Manufacturers vs Dealers', value: `${ov.total_manufacturers} / ${ov.total_dealers_and_distributors}`, sub: `Direct Email/Phone: ${ov.total_with_public_contact}` },
          { label: 'Verified Coordinates', value: ov.total_with_verified_coordinates, sub: 'Null until geocoded' },
          { label: 'Duplicate Candidates', value: ov.total_duplicate_candidates, sub: 'Queued — never auto-merged' },
          { label: 'Records Needing Review', value: ov.total_requiring_review, sub: 'Missing PIN / conflict notes' },
          { label: 'Districts In Progress', value: ov.districts_in_progress, sub: `Paused/Active queue` },
          { label: 'Latest Batch Observed', value: ov.last_research_date, sub: `LGD State 27 · 36 Reconciled` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800"
          >
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {kpi.label}
            </div>
            <div className="font-mono text-xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1 tabular-nums">
              {kpi.value}
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5 truncate">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Top-Level Workspace Switcher: Explorer | 36-District Quality Audit | MIDC Registry | Udyam Aggregates */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs font-semibold">
        {[
          { id: 'explorer' as const, label: '36-District Explorer & Companies' },
          {
            id: 'quality' as const,
            label: `36-District Quality Audit (${qualitySummary?.districts_reconciled ?? 36}/36 LGD)`,
          },
          {
            id: 'midc' as const,
            label: `MIDC Industrial-Area Registry (${midcAreas.length})`,
          },
          {
            id: 'udyam' as const,
            label: `Udyam MSME Aggregates (${udyamAggregates.filter((u) => u.data_status === 'official_ogd_imported').length}/36)`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setWorkspaceTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg cursor-pointer transition-colors ${
              workspaceTab === tab.id
                ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {workspaceTab !== 'explorer' && (
        <MaharashtraQualityDashboardPanel
          mode={workspaceTab}
          qualitySummary={qualitySummary}
          correctionAudit={correctionAudit}
          midcAreas={midcAreas}
          udyamAggregates={udyamAggregates}
          canMutate={canMutate}
          loading={loadingQuality}
          onImportUdyamCsv={handleImportUdyamCsv}
          onSelectDistrict={(districtId) => {
            setSelectedDistrictId(districtId);
            setWorkspaceTab('explorer');
          }}
        />
      )}

      {/* Two-Column Master-Detail Layout: 36-District Tracker + Selected District Deep Dive */}
      {workspaceTab === 'explorer' && (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Official 36-District Master Progress Table */}
        <div className="xl:col-span-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                Official 36 Maharashtra Districts (Execution Order)
              </h2>
              <span className="font-mono text-[11px] text-zinc-500">
                {filteredDistricts.length} / 36
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={districtSearch}
                  onChange={(e) => setDistrictSearch(e.target.value)}
                  placeholder="Filter district, division, or MIDC..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs"
                />
              </div>
              <div className="flex items-center gap-1 bg-zinc-100 dark:bg-[#0B1220] p-1 rounded-lg text-[11px] font-semibold">
                {(['all', '1', '2', '3'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPhaseFilter(p)}
                    className={`px-2 py-1 rounded-md cursor-pointer ${
                      phaseFilter === p
                        ? 'bg-white dark:bg-[#111317] text-[#09090B] dark:text-[#B8F34A]'
                        : 'text-zinc-500'
                    }`}
                  >
                    {p === 'all' ? 'All' : `P${p}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="max-h-[680px] overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800">
            {filteredDistricts.map((dist) => {
              const status = dist.progress?.status ?? 'pending';
              const badge = STATUS_BADGE[status];
              const isSelected = dist.district_id === selectedDistrictId;
              const importedCount = dist.progress?.companies_imported ?? 0;

              return (
                <div
                  key={dist.district_id}
                  onClick={() => {
                    setSelectedDistrictId(dist.district_id);
                    setCategoryFilter('All');
                    setSizeFilter('All');
                    setCompanySearch('');
                  }}
                  className={`p-3.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-sky-50/80 dark:bg-sky-950/30 border-l-4 border-l-[#B8F34A]'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-zinc-400 w-6 shrink-0">
                        #{String(dist.sequence_order).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-[#09090B] dark:text-[#F4F4F2] truncate">
                          {dist.district_name}
                          {dist.former_or_alt_name ? (
                            <span className="font-normal text-zinc-400 ml-1">
                              ({dist.former_or_alt_name})
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          LGD {dist.lgd_district_code} · {dist.marathi_name} · {dist.division} Div. · {dist.major_midc_zones.length} MIDC zones
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-bold text-[#09090B] dark:text-[#F4F4F2]">
                        {importedCount}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Per-District Detailed Progress, Companies, Report, Duplicates & Import */}
        <div className="xl:col-span-7 space-y-4">
          {loadingDetail || !detailData ? (
            <div className="p-8 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex items-center justify-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading district dossier...
            </div>
          ) : (
            <>
              {/* District Header Card */}
              <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#09090B] dark:text-[#B8F34A]">
                        District #{String(detailData.district.sequence_order).padStart(2, '0')} · Phase {detailData.district.phase}
                      </span>
                      {detailData.progress && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${STATUS_BADGE[detailData.progress.status].cls}`}
                        >
                          {STATUS_BADGE[detailData.progress.status].label}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
                      {detailData.district.district_name} District
                      {detailData.district.former_or_alt_name
                        ? ` (${detailData.district.former_or_alt_name})`
                        : ''}
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      LGD {detailData.district.lgd_district_code} · {detailData.district.marathi_name} · HQ: {detailData.district.headquarters} · {detailData.district.division} Division · {detailData.companies.length} imported company records
                    </p>
                  </div>

                  {/* Per-District Export + Status Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`/api/maharashtra-db/districts/${detailData.district.district_id}/export?format=csv`}
                      download
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    >
                      <Download className="w-3 h-3" />
                      CSV
                    </a>
                    <a
                      href={`/api/maharashtra-db/districts/${detailData.district.district_id}/export?format=json`}
                      download
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    >
                      <Download className="w-3 h-3" />
                      JSON
                    </a>

                    {canMutate && detailData.progress && (
                      <>
                        {detailData.progress.status === 'pending' ||
                        detailData.progress.status === 'paused' ? (
                          <button
                            type="button"
                            disabled={savingAction === `status-${detailData.district.district_id}`}
                            onClick={() =>
                              void handleUpdateDistrictStatus(
                                { ...detailData.district, progress: detailData.progress },
                                'in_progress'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-[11px] font-semibold cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            {detailData.progress.status === 'paused' ? 'Resume' : 'Start Research'}
                          </button>
                        ) : detailData.progress.status === 'in_progress' ? (
                          <button
                            type="button"
                            disabled={savingAction === `status-${detailData.district.district_id}`}
                            onClick={() =>
                              void handleUpdateDistrictStatus(
                                { ...detailData.district, progress: detailData.progress },
                                'paused'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Pause className="w-3 h-3" />
                            Pause
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={savingAction === `status-${detailData.district.district_id}`}
                            onClick={() =>
                              void handleUpdateDistrictStatus(
                                { ...detailData.district, progress: detailData.progress },
                                'needs_reverification'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-orange-300 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-[11px] font-semibold cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Flag Re-Verify
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Mapped MIDC Areas */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                    Mapped MIDC Zones & Industrial Clusters ({detailData.district.major_midc_zones.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detailData.district.major_midc_zones.map((zone) => (
                      <span
                        key={zone}
                        className="text-[11px] px-2 py-0.5 rounded bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                      >
                        {zone}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Sub-Tab Bar */}
                <div className="flex flex-wrap gap-1 pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs font-semibold">
                  {[
                    { id: 'companies' as const, label: `Verified Companies (${detailData.companies.length})`, icon: Building2 },
                    { id: 'report' as const, label: 'Completion Report & Audit', icon: FileText },
                    {
                      id: 'duplicates' as const,
                      label: `Duplicate Queue (${detailData.duplicates.filter((d) => d.status === 'pending_review').length})`,
                      icon: GitMerge,
                    },
                    ...(canMutate
                      ? [{ id: 'import' as const, label: 'CSV Import & Jobs', icon: Upload }]
                      : []),
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDetailSubTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                          detailSubTab === tab.id
                            ? 'bg-zinc-100 dark:bg-[#B8F34A]/15 text-[#09090B] dark:text-[#B8F34A]'
                            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SUBTAB 1: VERIFIED COMPANIES TABLE */}
              {detailSubTab === 'companies' && (
                <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                  {detailData.companies.length === 0 ? (
                    <div className="p-8 text-center space-y-2">
                      <Clock className="w-8 h-8 text-zinc-400 mx-auto" />
                      <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                        {detailData.district.district_name} is Queued (Pending Research)
                      </div>
                      <p className="text-xs text-zinc-500 max-w-md mx-auto">
                        Per strict one-district-at-a-time execution rules, no unverified companies have been bulk-populated for {detailData.district.district_name}.
                        Complete preceding districts first (Next queued: #{ov.districts_researched + 1} {ov.active_checkpoint.next_district_name ?? 'N/A'}).
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={companySearch}
                            onChange={(e) => setCompanySearch(e.target.value)}
                            placeholder="Search company, MIDC, product, or spare part..."
                            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Filter className="w-3.5 h-3.5 text-zinc-400" />
                          <select
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs max-w-[180px]"
                          >
                            {districtCategories.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <select
                            value={sizeFilter}
                            onChange={(e) => setSizeFilter(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs"
                          >
                            {['All', 'Large', 'Medium', 'Small', 'Micro', 'Unknown'].map((s) => (
                              <option key={s} value={s}>
                                Size: {s}
                              </option>
                            ))}
                          </select>
                          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#09090B] p-0.5 text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setCompanyViewMode('table')}
                              className={`px-2 py-1 rounded-md cursor-pointer ${
                                companyViewMode === 'table'
                                  ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                                  : 'text-zinc-500'
                              }`}
                            >
                              Table
                            </button>
                            <button
                              type="button"
                              onClick={() => setCompanyViewMode('cards')}
                              className={`px-2 py-1 rounded-md cursor-pointer ${
                                companyViewMode === 'cards'
                                  ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                                  : 'text-zinc-500'
                              }`}
                            >
                              Cards
                            </button>
                          </div>
                        </div>
                      </div>

                      {companyViewMode === 'table' ? (
                        <div className="p-3">
                          <DataTable<IndustrialCompanyRecord>
                            data={filteredCompanies}
                            searchPlaceholder="Quick filter rows in table..."
                            initialPageSize={10}
                            caption={`Verified industrial companies in ${detailData.district.district_name}`}
                            columns={
                              [
                                {
                                  accessorKey: 'company_name',
                                  header: 'Company',
                                  cell: ({ row }) => (
                                    <div className="min-w-[180px]">
                                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                                        {row.original.company_name}
                                      </div>
                                      <div className="text-[11px] text-zinc-500 truncate max-w-[260px]">
                                        {row.original.industrial_area || row.original.city}
                                      </div>
                                    </div>
                                  ),
                                },
                                {
                                  accessorKey: 'business_category',
                                  header: 'Category',
                                  cell: ({ row }) => (
                                    <div>
                                      <div className="text-zinc-800 dark:text-zinc-200">
                                        {row.original.business_category}
                                      </div>
                                      <div className="text-[10px] text-zinc-500">
                                        {row.original.manufacturing_or_trading}
                                      </div>
                                    </div>
                                  ),
                                },
                                {
                                  accessorKey: 'verification_level',
                                  header: 'Level',
                                  cell: ({ row }) => (
                                    <span className="font-mono text-[11px] font-semibold text-[#09090B] dark:text-[#B8F34A]">
                                      L{row.original.verification_level}
                                    </span>
                                  ),
                                },
                                {
                                  accessorKey: 'enterprise_size',
                                  header: 'Size',
                                },
                                {
                                  accessorKey: 'operating_status',
                                  header: 'Status',
                                },
                                {
                                  id: 'actions',
                                  header: 'Evidence',
                                  enableSorting: false,
                                  cell: ({ row }) => (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setInspectCompany(row.original);
                                        setReverifyLevel(row.original.verification_level);
                                        setReverifyNotes(row.original.evidence_notes);
                                      }}
                                      className="px-2.5 py-1 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      Inspect
                                    </button>
                                  ),
                                },
                              ] as Array<LegacyColumnDef<IndustrialCompanyRecord, any>>
                            }
                          />
                        </div>
                      ) : (
                      <div className="divide-y divide-zinc-200 dark:divide-zinc-800 max-h-[600px] overflow-y-auto">
                        {filteredCompanies.map((comp) => (
                          <div
                            key={comp.company_id}
                            className="p-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors space-y-2"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                                    {comp.company_name}
                                  </span>
                                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-[#09090B] dark:text-[#B8F34A] border border-sky-200 dark:border-sky-800">
                                    Level {comp.verification_level}
                                  </span>
                                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                                    {comp.enterprise_size}
                                  </span>
                                </div>
                                <div className="text-xs text-zinc-600 dark:text-zinc-300">
                                  {comp.business_category} · <span className="text-zinc-500">{comp.manufacturing_or_trading}</span>
                                </div>
                                <div className="text-[11px] text-zinc-500 flex items-start gap-1">
                                  <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-zinc-400" />
                                  <span>{comp.full_address}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {comp.website && (
                                  <a
                                    href={comp.website}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-[#09090B] dark:text-[#B8F34A] hover:bg-zinc-50 dark:hover:bg-zinc-800"
                                  >
                                    <Globe className="w-3 h-3" />
                                    Source
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectCompany(comp);
                                    setReverifyLevel(comp.verification_level);
                                    setReverifyNotes(comp.evidence_notes);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-[11px] font-semibold cursor-pointer"
                                >
                                  Inspect Evidence
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-zinc-500">
                              <span>Operating: {comp.operating_status}</span>
                              <span>Contact: {comp.contact_verification_status}</span>
                              <span>Stock: {comp.stock_availability}</span>
                              <span>Sources: {comp.source_evidence.length}</span>
                              <span>Observed: {comp.last_verified_at}</span>
                              {comp.conflict_notes && (
                                <span className="text-amber-600 dark:text-amber-400 font-sans font-medium">
                                  Flagged Note
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* SUBTAB 2: COMPLETION REPORT & COVERAGE AUDIT */}
              {detailSubTab === 'report' && detailData.completionReport && (
                <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2]">
                      {detailData.district.district_name} District Completion Report & Data Quality Audit
                    </h3>
                    <span className="font-mono text-[11px] text-zinc-500">
                      Next Checkpoint: {detailData.completionReport.resumable_checkpoint.next_queued_district_name ?? 'None'}
                    </span>
                  </div>

                  {/* Honest Coverage Distinction Box (Section 11) */}
                  <div className="p-4 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 space-y-1.5">
                    <div className="font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      Coverage Honesty & Zero-Fabrication Audit
                    </div>
                    <p className="text-zinc-700 dark:text-zinc-300">
                      <strong>Registered MSME Universe:</strong> {detailData.completionReport.coverage_honesty_notes.registered_msme_universe_note}
                    </p>
                    <p className="text-zinc-700 dark:text-zinc-300">
                      <strong>Imported Publicly Verifiable Scope:</strong> {detailData.completionReport.coverage_honesty_notes.publicly_discoverable_scope_note}
                    </p>
                    <p className="text-zinc-700 dark:text-zinc-300">
                      <strong>Verification Integrity:</strong> {detailData.completionReport.coverage_honesty_notes.verified_active_scope_note}
                    </p>
                    <p className="text-zinc-700 dark:text-zinc-300">
                      <strong>Inventory Integrity:</strong> {detailData.completionReport.coverage_honesty_notes.confirmed_stock_scope_note}
                    </p>
                  </div>

                  {/* Breakdown Grids */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        6-Level Verification Distribution
                      </div>
                      {detailData.completionReport.breakdown_by_verification_level.map((row) => (
                        <div key={row.level} className="flex items-center justify-between gap-2">
                          <span className="text-zinc-600 dark:text-zinc-300 truncate">{row.label}</span>
                          <span className="font-mono font-bold">{row.count}</span>
                        </div>
                      ))}
                    </div>

                    <div className="p-4 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        Enterprise Size & Business Model Mix
                      </div>
                      {detailData.completionReport.breakdown_by_enterprise_size.map((row) => (
                        <div key={row.size} className="flex items-center justify-between">
                          <span className="text-zinc-600 dark:text-zinc-300">Size: {row.size}</span>
                          <span className="font-mono font-bold">{row.count}</span>
                        </div>
                      ))}
                      <div className="pt-2 border-t border-zinc-200 dark:border-zinc-700 space-y-1">
                        {detailData.completionReport.breakdown_by_business_model.map((row) => (
                          <div key={row.model} className="flex items-center justify-between">
                            <span className="text-zinc-600 dark:text-zinc-300">{row.model}</span>
                            <span className="font-mono font-bold">{row.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Out-of-District Rejected Leads */}
                  {detailData.completionReport.rejected_out_of_district.length > 0 && (
                    <div className="space-y-2">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        Out-of-District Leads Rejected ({detailData.completionReport.rejected_out_of_district.length})
                      </div>
                      <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-800">
                        {detailData.completionReport.rejected_out_of_district.map((rej) => (
                          <div key={rej.company_name} className="p-3 space-y-0.5">
                            <div className="font-semibold text-rose-700 dark:text-rose-400">
                              {rej.company_name} — Actual: {rej.actual_location}
                            </div>
                            <div className="text-zinc-600 dark:text-zinc-400">{rej.reason}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Known Gaps & Sources Consulted */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        Sources Consulted ({detailData.completionReport.sources_consulted.length})
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400">
                        {detailData.completionReport.sources_consulted.map((src) => (
                          <li key={src}>{src}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        Known Data Gaps & Next Audit Steps
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400">
                        {detailData.completionReport.known_data_gaps.map((gap) => (
                          <li key={gap}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* SUBTAB 3: DUPLICATE & SUBSIDIARY REVIEW QUEUE */}
              {detailSubTab === 'duplicates' && (
                <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
                  {detailData.duplicates.length === 0 ? (
                    <div className="p-8 text-center text-xs text-zinc-500">
                      No flagged duplicate or subsidiary candidates for {detailData.district.district_name}.
                    </div>
                  ) : (
                    detailData.duplicates.map((dup) => (
                      <div key={dup.id} className="p-4 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                            {dup.candidate_company_name}
                            <span className="text-zinc-400 font-normal mx-1.5">vs.</span>
                            <span className="text-[#09090B] dark:text-[#B8F34A]">{dup.primary_company_name}</span>
                          </div>
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            {dup.similarity_score}% match · {dup.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-zinc-600 dark:text-zinc-300">{dup.match_reason}</div>
                        <div className="text-[11px] text-zinc-500">
                          Candidate Address: {dup.candidate_address}
                        </div>
                        <div className="text-[11px] text-zinc-500">{dup.review_notes}</div>

                        {canMutate && dup.status === 'pending_review' && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={savingAction === `dup-${dup.id}`}
                              onClick={() => void handleResolveDuplicate(dup, 'marked_subsidiary')}
                              className="px-2.5 py-1 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer"
                            >
                              Mark Subsidiary / JV
                            </button>
                            <button
                              type="button"
                              disabled={savingAction === `dup-${dup.id}`}
                              onClick={() => void handleResolveDuplicate(dup, 'kept_separate')}
                              className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 font-semibold cursor-pointer"
                            >
                              Keep Separate
                            </button>
                            <button
                              type="button"
                              disabled={savingAction === `dup-${dup.id}`}
                              onClick={() => void handleResolveDuplicate(dup, 'merged')}
                              className="px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold cursor-pointer"
                            >
                              Approve Alias Merge
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* SUBTAB 4: ADMIN IDEMPOTENT CSV IMPORT & JOB HISTORY */}
              {detailSubTab === 'import' && canMutate && (
                <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4 text-xs">
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                      Idempotent District CSV Import — {detailData.district.district_name}
                    </h3>
                    <p className="text-zinc-500 mt-0.5">
                      Every row requires a real public <span className="font-mono">source_url</span>. Exact matches update provenance idempotently; uncertain matches go to the Duplicate Review Queue; synthetic/DEMO rows are rejected automatically.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Batch Source Label</label>
                      <input
                        type="text"
                        value={csvSourceLabel}
                        onChange={(e) => setCsvSourceLabel(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => setCsvText(SAMPLE_CSV_TEMPLATE)}
                        className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Load CSV Header Format Example
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={6}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder="Paste CSV rows with columns: company_name,city,industrial_area,MIDC_name,full_address,pincode,website,enterprise_size,business_category,industry_sector,manufacturing_or_trading,source_name,source_url,verification_level"
                    className="w-full p-3 rounded-lg font-mono text-[11px] bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                  />

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={savingAction === 'csv-import' || !csvText.trim()}
                      onClick={() => void handleCsvImport()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {savingAction === 'csv-import' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      Validate, Deduplicate & Import into {detailData.district.district_name}
                    </button>
                  </div>

                  {importFeedback && (
                    <div className="p-3 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 space-y-1">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {importFeedback.summary}
                      </div>
                      {importFeedback.warnings.map((w) => (
                        <div key={w} className="text-amber-700 dark:text-amber-400">
                          • {w}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Import Job Audit History */}
                  <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                    <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-[#09090B] dark:text-[#B8F34A]" />
                      Recent Import Jobs ({detailData.importJobs.length})
                    </div>
                    {detailData.importJobs.map((job) => (
                      <div
                        key={job.job_id}
                        className="p-3 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="font-semibold text-[#09090B] dark:text-[#B8F34A]">{job.job_id}</span>
                          <span className="text-zinc-500">{job.created_at.slice(0, 19).replace('T', ' ')}</span>
                        </div>
                        <div className="font-medium text-[#09090B] dark:text-[#F4F4F2]">{job.source_label}</div>
                        <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                          Rows: {job.total_rows} · Inserted: {job.inserted_count} · Updated: {job.updated_count} · Duplicates Flagged: {job.duplicate_flagged_count} · Rejected: {job.rejected_count}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      )}

      {/* Source Evidence & Verification Inspector Modal */}
      {inspectCompany && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] text-[#09090B] dark:text-[#B8F34A]">
                  {inspectCompany.company_id} · {inspectCompany.district} District, Maharashtra
                </div>
                <h3 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                  {inspectCompany.company_name}
                </h3>
                <div className="text-zinc-500 mt-0.5">
                  {inspectCompany.business_category} · {inspectCompany.enterprise_size} · {inspectCompany.manufacturing_or_trading}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectCompany(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {inspectCompany.business_description}
            </p>

            {/* Structured Attributes Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800">
              <div>
                <div className="text-zinc-400 text-[10px] uppercase">Verified Address</div>
                <div className="font-medium text-[#09090B] dark:text-[#F4F4F2] mt-0.5">{inspectCompany.full_address}</div>
              </div>
              <div>
                <div className="text-zinc-400 text-[10px] uppercase">MIDC / Industrial Area</div>
                <div className="font-medium text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                  {inspectCompany.MIDC_name ?? inspectCompany.industrial_area ?? 'Not specified'}
                </div>
              </div>
              <div>
                <div className="text-zinc-400 text-[10px] uppercase">Coordinates & Geocode Status</div>
                <div className="font-mono mt-0.5">
                  {inspectCompany.latitude !== null && inspectCompany.longitude !== null
                    ? `${inspectCompany.latitude}, ${inspectCompany.longitude}`
                    : 'null (never fabricated)'}{' '}
                  · {inspectCompany.location_verification_status}
                </div>
              </div>
              <div>
                <div className="text-zinc-400 text-[10px] uppercase">INDIQ Stock & Opt-In</div>
                <div className="font-mono mt-0.5">
                  Stock: {inspectCompany.stock_availability} · Opt-In: {String(inspectCompany.inventory_sharing_opt_in)}
                </div>
              </div>
              <div>
                <div className="text-zinc-400 text-[10px] uppercase">Manufactured / Handled Products</div>
                <div className="mt-0.5 text-zinc-700 dark:text-zinc-300">
                  {inspectCompany.manufactured_products.length > 0
                    ? inspectCompany.manufactured_products.join(', ')
                    : inspectCompany.component_types.join(', ') || 'Pending enrichment'}
                </div>
              </div>
              <div>
                <div className="text-zinc-400 text-[10px] uppercase">Spare Parts Categories</div>
                <div className="mt-0.5 text-zinc-700 dark:text-zinc-300">
                  {inspectCompany.spare_parts_categories.join(', ') || 'None specified'}
                </div>
              </div>
            </div>

            {inspectCompany.conflict_notes && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>Conflict / Audit Note:</strong> {inspectCompany.conflict_notes}
                </div>
              </div>
            )}

            {/* Source Evidence List */}
            <div className="space-y-2">
              <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                Source Evidence & Provenance ({inspectCompany.source_evidence.length})
              </div>
              <div className="space-y-2">
                {inspectCompany.source_evidence.map((ev) => (
                  <div
                    key={ev.evidence_id}
                    className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        {ev.source_name}{' '}
                        <span className="font-mono font-normal text-zinc-400">
                          ({ev.source_type} · {ev.observed_at})
                        </span>
                      </div>
                      <div className="text-zinc-600 dark:text-zinc-400">{ev.evidence_summary}</div>
                    </div>
                    <a
                      href={ev.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#09090B] dark:text-[#B8F34A] font-semibold shrink-0"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Admin Re-Verification Form */}
            {canMutate && (
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  Admin 6-Level Verification Audit
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={reverifyLevel}
                    onChange={(e) =>
                      setReverifyLevel(Number(e.target.value) as IndustrialVerificationLevel)
                    }
                    className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                  >
                    {([1, 2, 3, 4, 5, 6] as IndustrialVerificationLevel[]).map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {INDUSTRIAL_VERIFICATION_LABELS[lvl]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={reverifyNotes}
                    onChange={(e) => setReverifyNotes(e.target.value)}
                    placeholder="Verification evidence notes..."
                    className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectCompany(null)}
                    className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={savingAction === `ver-${inspectCompany.company_id}`}
                    onClick={() => void handleSaveCompanyVerification()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer"
                  >
                    {savingAction === `ver-${inspectCompany.company_id}` && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    Save Verification Level
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
