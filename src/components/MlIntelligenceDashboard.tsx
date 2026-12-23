import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  CheckCircle2,
  Cpu,
  Database,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import { apiFetch } from '../lib/apiClient';
import type {
  MlLifecycleState,
  MlPlatformOverviewResponse,
  ModuleMlModelMetadata,
} from '../types/ml';
import { INDIQ_MODULE_META, type IndiqModuleId } from '../types/network';

const STATUS_STYLE_MAP: Record<MlLifecycleState, { label: string; className: string }> = {
  ready: {
    label: 'READY · WEIGHTS LOADED',
    className:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
  },
  trained: {
    label: 'TRAINED · STAGED',
    className: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30',
  },
  dataset_ready: {
    label: 'DATASET READY',
    className: 'bg-[#B8F34A]/20 text-[#3F6212] dark:text-[#B8F34A] border-[#B8F34A]/40',
  },
  awaiting_real_training_data: {
    label: 'AWAITING REAL TRAINING DATA',
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
  },
  insufficient_training_data: {
    label: 'INSUFFICIENT TRAINING DATA',
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
  },
  training: {
    label: 'TRAINING',
    className: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30',
  },
  model_loading: {
    label: 'LOADING ARTIFACT',
    className: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30',
  },
  training_failed: {
    label: 'TRAINING FAILED',
    className: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30',
  },
  model_load_failed: {
    label: 'LOAD FAILED · FALLBACK ACTIVE',
    className: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30',
  },
  degraded: {
    label: 'DEGRADED · TS FALLBACK',
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
  },
  disabled: {
    label: 'DISABLED · TS FALLBACK',
    className: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
  },
};

function fmtMetric(val: number | null | undefined, digits = 3): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return val.toFixed(digits);
}

export function MlIntelligenceDashboard() {
  const { isAdmin, notify } = useIndiq();
  const { isDemoMode, activeDemoAccount } = useDemo();
  const canViewMl = isAdmin || activeDemoAccount?.roleId === 'platform_admin_sandbox';

  const [overview, setOverview] = useState<MlPlatformOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [validationLog, setValidationLog] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/ml/overview');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Failed to load ML overview (HTTP ${res.status})`);
      }
      setOverview(data as MlPlatformOverviewResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach ML governance API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canViewMl) {
      void loadOverview();
    } else {
      setLoading(false);
    }
  }, [canViewMl, loadOverview]);

  const handleValidateDataset = async (module: IndiqModuleId | 'all') => {
    setBusyAction(`validate:${module}`);
    setValidationLog(null);
    try {
      const res = await apiFetch('/api/ml/dataset/validate', {
        method: 'POST',
        body: JSON.stringify({ module }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Dataset validation failed.');
      setValidationLog(JSON.stringify(data, null, 2));
      notify(
        module === 'all'
          ? 'Validated datasets across all 7 INDIQ modules.'
          : `Validated ${INDIQ_MODULE_META[module].code} dataset.`,
        'info'
      );
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Dataset validation error.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTrainModule = async (module: IndiqModuleId | 'all', autoPromote = false) => {
    if (!isAdmin) {
      notify(
        'Training & promotion require a verified Firebase Admin account (blocked inside Demo Sandbox).',
        'warning'
      );
      return;
    }
    setBusyAction(`train:${module}`);
    try {
      const res = await apiFetch('/api/ml/train', {
        method: 'POST',
        body: JSON.stringify({ module, autoPromote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Training pipeline failed.');
      setValidationLog(JSON.stringify(data, null, 2));
      notify('Python ML training pipeline completed.', 'success');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Training trigger failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleModelTransition = async (
    module: IndiqModuleId,
    action: 'promote' | 'rollback'
  ) => {
    if (!isAdmin) {
      notify(
        'Model promotion and rollback require a verified Firebase Admin account.',
        'warning'
      );
      return;
    }
    setBusyAction(`${action}:${module}`);
    try {
      const res = await apiFetch(`/api/ml/models/${module}/${action}`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `Model ${action} failed.`);
      setValidationLog(JSON.stringify(data, null, 2));
      notify(`Executed ${action} for ${INDIQ_MODULE_META[module].code}.`, 'info');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : `Failed to ${action} model.`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  if (!canViewMl) {
    return (
      <div className="p-6 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-2">
        <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold text-sm">
          <Lock className="w-4 h-4" />
          Admin Access Required
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          ML Intelligence governance, dataset readiness audits, and model weights registries are restricted to verified INDIQ Platform Administrators.
        </p>
      </div>
    );
  }

  const overallBadge = overview
    ? STATUS_STYLE_MAP[overview.overallStatus] ?? STATUS_STYLE_MAP.awaiting_real_training_data
    : STATUS_STYLE_MAP.awaiting_real_training_data;

  const evaluatedModules: ModuleMlModelMetadata[] = (overview?.modules ?? []).filter(
    (m) => m.metrics && m.metrics.sampleCount > 0
  );

  return (
    <div className="space-y-6">
      {/* Header & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#09090B] dark:text-[#B8F34A]" />
            <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              INDIQ ML Intelligence & Model Governance
            </h1>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Real lifecycle state across all 7 industrial modules. Deterministic engineering rules always enforce hard safety &amp; tolerance constraints.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded border font-mono text-[11px] font-semibold ${overallBadge.className}`}
          >
            {overallBadge.label}
          </span>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#111317] text-xs font-medium text-[#09090B] dark:text-[#F4F4F2] hover:border-zinc-400 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {isDemoMode && !isAdmin && (
        <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Demo Admin Sandbox Read-Only Inspection:</span>{' '}
            Dataset validation and monitoring telemetry are live. Production model training, promotion, and rollback actions remain strictly locked to verified Firebase Admin credentials, and demo session events are never included in training datasets.
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SECTION 1: ML OVERVIEW */}
      {overview && (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                FastAPI Service
              </div>
              <div className="text-sm font-semibold mt-1 text-[#09090B] dark:text-[#F4F4F2]">
                {!overview.serviceConfigured
                  ? 'Not Configured (TS Mode)'
                  : overview.serviceReachable
                    ? 'Connected'
                    : 'Unreachable (TS Fallback)'}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5 font-mono">
                {overview.featureSchemaVersion}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Ready Models
              </div>
              <div className="font-mono text-2xl font-bold mt-1 tabular-nums text-[#09090B] dark:text-[#F4F4F2]">
                {overview.readyModulesCount} / 7
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Weights loaded &amp; verified</div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Awaiting Real Data
              </div>
              <div className="font-mono text-2xl font-bold mt-1 tabular-nums text-amber-600 dark:text-amber-400">
                {overview.awaitingDataModulesCount}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Modules needing outcomes</div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Labeled Outcomes
              </div>
              <div className="font-mono text-2xl font-bold mt-1 tabular-nums text-[#09090B] dark:text-[#F4F4F2]">
                {overview.dataSummary.labeledOutcomesTotal}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {overview.dataSummary.productionEventsTotal} total prod events
              </div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Demo Isolated
              </div>
              <div className="font-mono text-2xl font-bold mt-1 tabular-nums text-zinc-600 dark:text-zinc-300">
                {overview.dataSummary.demoEventsIsolated}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Excluded from training</div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Last Activity
              </div>
              <div className="font-mono text-xs font-semibold mt-1 text-[#09090B] dark:text-[#F4F4F2]">
                {overview.lastTrainingAt
                  ? `Train: ${overview.lastTrainingAt.slice(0, 10)}`
                  : 'Train: Never'}
              </div>
              <div className="font-mono text-[11px] text-zinc-500 mt-1">
                {overview.lastInferenceAt
                  ? `Inf: ${overview.lastInferenceAt.slice(11, 19)} UTC`
                  : 'Inf: None yet'}
              </div>
            </div>
          </section>

          {/* SECTION 2: 7-MODULE INTELLIGENCE CARDS */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                7-Module ML Lifecycle &amp; Dataset Readiness
              </h2>
              <span className="font-mono text-[11px] text-zinc-500">
                PARTDNA · CAPACITYX · SURPLUSX · JOBBRIDGE · SERVICEGRAPH · LOADMESH · TRUSTMESH
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {overview.modules.map((mod) => {
                const readiness = overview.datasetReadiness.find((d) => d.module === mod.module);
                const meta = INDIQ_MODULE_META[mod.module];
                const badge = STATUS_STYLE_MAP[mod.status] ?? STATUS_STYLE_MAP.awaiting_real_training_data;

                return (
                  <div
                    key={mod.module}
                    className="p-5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs font-bold text-[#09090B] dark:text-[#B8F34A]">
                            {meta.code}
                          </div>
                          <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                            {meta.title}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 text-xs">
                        <div>
                          <div className="text-[11px] text-zinc-500">Active Version</div>
                          <div className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                            {mod.modelVersion ?? 'None (TS Rules)'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-500">Weights Loaded</div>
                          <div className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                            {mod.modelWeightsLoaded ? 'true (Verified SHA)' : 'false'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-500">Labeled Outcomes</div>
                          <div className="font-mono font-semibold tabular-nums text-[#09090B] dark:text-[#F4F4F2]">
                            {readiness?.labeledSamples ?? 0} / {readiness?.minRequiredSamples ?? 25}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-zinc-500">Pos / Neg / Groups</div>
                          <div className="font-mono font-semibold tabular-nums text-[#09090B] dark:text-[#F4F4F2]">
                            {readiness?.positiveSamples ?? 0} / {readiness?.negativeSamples ?? 0} /{' '}
                            {readiness?.uniqueGroups ?? 0}
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                        {readiness?.warnings[0] || mod.notes}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleValidateDataset(mod.module)}
                        className="px-2.5 py-1 rounded border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium hover:border-zinc-400 dark:text-zinc-200 cursor-pointer disabled:opacity-50"
                      >
                        {busyAction === `validate:${mod.module}` ? 'Validating...' : 'Validate'}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null || !isAdmin}
                        title={
                          isAdmin
                            ? 'Train Python model on labeled production data'
                            : 'Requires real Firebase Admin sign-in'
                        }
                        onClick={() => void handleTrainModule(mod.module, false)}
                        className="px-2.5 py-1 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                      >
                        {busyAction === `train:${mod.module}` ? 'Training...' : 'Train'}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null || !isAdmin || !mod.trainedAt}
                        onClick={() => void handleModelTransition(mod.module, 'promote')}
                        className="px-2.5 py-1 rounded border border-emerald-500/40 text-emerald-700 dark:text-emerald-400 text-[11px] font-medium cursor-pointer disabled:opacity-40"
                      >
                        Promote
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null || !isAdmin || !mod.previousVersion}
                        onClick={() => void handleModelTransition(mod.module, 'rollback')}
                        className="px-2.5 py-1 rounded border border-rose-500/40 text-rose-700 dark:text-rose-400 text-[11px] font-medium cursor-pointer disabled:opacity-40"
                      >
                        Rollback
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION 3 & 4: DATA INTELLIGENCE + PERFORMANCE COMPARISON */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="p-5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-zinc-500" />
                  <h2 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    Data Intelligence &amp; Isolation Audit
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {overview.dataSummary.retentionDays}d retention
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800">
                  <div className="text-zinc-500">Production Labeled</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                    {overview.dataSummary.labeledOutcomesTotal}
                  </div>
                </div>
                <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800">
                  <div className="text-zinc-500">Pending Outcomes</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                    {overview.dataSummary.pendingOutcomesTotal}
                  </div>
                </div>
                <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800">
                  <div className="text-zinc-500">Demo Quarantined</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums text-amber-600 dark:text-amber-400">
                    {overview.dataSummary.demoEventsIsolated}
                  </div>
                </div>
                <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800">
                  <div className="text-zinc-500">Cancelled (Tracked)</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                    {overview.dataSummary.cancelledOutcomesTotal ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800">
                  <div className="text-zinc-500">Disputed Quarantined</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums text-rose-600 dark:text-rose-400">
                    {overview.dataSummary.disputedOutcomesTotal ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800">
                  <div className="text-zinc-500">Manual Review Needed</div>
                  <div className="font-mono text-lg font-bold mt-0.5 tabular-nums text-amber-600 dark:text-amber-400">
                    {overview.dataSummary.manualVerificationTotal ?? 0}
                  </div>
                </div>
              </div>

              <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Actor IDs use HMAC-SHA256 pseudonymization (raw email, phone, GSTIN &amp; OTPs stripped). Ledger:{' '}
                    <span className="font-mono">{overview.dataSummary.storageBackend ?? 'ndjson_locked_single_node'}</span>{' '}
                    · Integrity:{' '}
                    <span className="font-mono">
                      {overview.dataSummary.integrityChainValid === false ? 'CHECK FAILED' : 'SHA-256 Verified'}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Unanswered RFQs, unclicked searches (<span className="font-mono">pending_outcome</span>), cancelled, disputed, and unverified records are excluded from supervised binary training.
                  </span>
                </div>
              </div>
            </section>

            <section className="p-5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowDownUp className="w-4 h-4 text-zinc-500" />
                  <h2 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    Model Performance &amp; Baseline Comparison
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">Group-Split Test Metrics</span>
              </div>

              {evaluatedModules.length === 0 ? (
                <div className="p-5 rounded border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5">
                  <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                    Insufficient test data — awaiting real production outcomes
                  </div>
                  <p>
                    No module has accumulated enough real labeled RFQ, quotation, and order outcomes to run a statistically valid held-out group split yet. Offline precision, ROC-AUC, NDCG@5, and calibration remain blank rather than displaying synthetic placeholder metrics.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {evaluatedModules.map((m) => (
                    <div
                      key={m.module}
                      className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between font-mono font-semibold">
                        <span>
                          {INDIQ_MODULE_META[m.module].code} · {m.modelVersion}
                        </span>
                        <span>
                          {m.metrics?.baselineComparison?.meetsPromotionThreshold
                            ? 'Beats Deterministic Baseline'
                            : 'Below Promotion Threshold'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 font-mono text-[11px]">
                        <div>AUC: {fmtMetric(m.metrics?.rocAuc)}</div>
                        <div>P@3: {fmtMetric(m.metrics?.precisionAt3)}</div>
                        <div>NDCG@5: {fmtMetric(m.metrics?.ndcgAt5)}</div>
                        <div>ECE: {fmtMetric(m.metrics?.calibrationError)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* SECTION 5: TRAINING MANAGEMENT */}
          <section className="p-5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  Training &amp; Registry Pipeline Controls
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Executes Python dataset validation and training scripts with SHA-256 artifact checksum verification.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleValidateDataset('all')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-[#09090B] dark:text-[#F4F4F2] hover:border-zinc-500 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {busyAction === 'validate:all' ? 'Validating All...' : 'Validate All Datasets'}
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null || !isAdmin}
                  onClick={() => void handleTrainModule('all', false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  <Play className="w-3.5 h-3.5" />
                  {busyAction === 'train:all' ? 'Running Pipeline...' : 'Run Training Pipeline'}
                </button>
              </div>
            </div>

            {validationLog && (
              <pre className="p-3 rounded bg-zinc-950 text-zinc-200 font-mono text-[11px] overflow-x-auto max-h-64">
                {validationLog}
              </pre>
            )}
          </section>

          {/* SECTION 6: MONITORING & DRIFT TELEMETRY */}
          <section className="p-5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-zinc-500" />
                <h2 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  Inference Telemetry, Fallbacks &amp; Feature Drift
                </h2>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                Last fallback: {overview.monitoring.lastFallbackReason ?? 'None'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800">
                <div className="text-zinc-500">Total Inferences</div>
                <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                  {overview.monitoring.totalInferences}
                </div>
              </div>
              <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800">
                <div className="text-zinc-500">FastAPI ML Hits</div>
                <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                  {overview.monitoring.fastapiMlInferences}
                </div>
              </div>
              <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800">
                <div className="text-zinc-500">Deterministic TS</div>
                <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                  {overview.monitoring.deterministicFallbackInferences}
                </div>
              </div>
              <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800">
                <div className="text-zinc-500">Mean / P95 Latency</div>
                <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                  {overview.monitoring.meanLatencyMs ?? 0}ms / {overview.monitoring.p95LatencyMs ?? 0}ms
                </div>
              </div>
              <div className="p-3 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800">
                <div className="text-zinc-500">Errors / Schema Fail</div>
                <div className="font-mono text-lg font-bold mt-0.5 tabular-nums">
                  {overview.monitoring.serviceFailures} /{' '}
                  {overview.monitoring.schemaValidationFailures}
                </div>
              </div>
            </div>

            {overview.monitoring.driftIndicators.length > 0 && (
              <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3">
                <div className="font-mono text-[11px] font-semibold text-zinc-500 mb-2">
                  TRACKED FEATURE BASELINES
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                  {overview.monitoring.driftIndicators.slice(0, 9).map((d) => (
                    <div
                      key={`${d.module}:${d.featureName}`}
                      className="px-3 py-2 rounded bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2"
                    >
                      <span className="font-mono truncate">
                        {d.module}:{d.featureName}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 shrink-0">
                        μ={d.baselineMean ?? '—'} · {d.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[11px] font-semibold text-zinc-500">
                  RECENT PRIVACY-MINIMIZED PRODUCTION EVENTS ({overview.recentEvents.length})
                </span>
                <span className="font-mono text-[11px] text-zinc-400">
                  <RotateCcw className="w-3 h-3 inline mr-1" />
                  NDJSON Append-Only Ledger
                </span>
              </div>
              {overview.recentEvents.length === 0 ? (
                <div className="text-xs text-zinc-500 py-2">
                  No production ML events written yet. Real searches, RFQs, quotations, and order outcomes append automatically here.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-56 overflow-y-auto text-xs">
                  {overview.recentEvents.slice(0, 12).map((ev) => (
                    <div key={ev.eventId} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-[#09090B] dark:text-[#B8F34A]">
                          {ev.module.toUpperCase()}
                        </span>{' '}
                        <span className="font-mono text-zinc-500">{ev.eventType}</span> ·{' '}
                        <span className="text-zinc-600 dark:text-zinc-300">
                          {ev.outcomeStatus}
                        </span>
                        {ev.querySanitized ? (
                          <span className="text-zinc-500 ml-2 truncate">
                            &ldquo;{ev.querySanitized}&rdquo;
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                        {ev.backendUsed} · {ev.createdAt.slice(11, 19)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
