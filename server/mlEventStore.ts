import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  INDIQ_FEATURE_SCHEMA_VERSION,
  MODULE_MIN_TRAINING_REQUIREMENTS,
} from '../src/lib/mlFeatures';
import type {
  MlBackendType,
  MlDatasetReadinessReport,
  MlEventCategory,
  MlLifecycleState,
  MlMonitoringSnapshot,
  MlOutcomeLabel,
  ModuleMlModelMetadata,
  StructuredMlEvent,
} from '../src/types/ml';
import { INDIQ_MODULE_META, type IndiqModuleId } from '../src/types/network';

const DEFAULT_DATA_DIR = process.env.INDIQ_DATA_DIR
  ? path.resolve(process.env.INDIQ_DATA_DIR)
  : path.resolve(process.cwd(), 'data');

const RETENTION_DAYS = Math.max(
  30,
  Number.parseInt(process.env.ML_RETENTION_DAYS || '365', 10) || 365
);

const BOOT_PSEUDO_SALT = crypto.randomBytes(32).toString('hex');

function resolveDataDir(overrideDir?: string): string {
  return overrideDir ? path.resolve(overrideDir) : DEFAULT_DATA_DIR;
}

export function pseudonymizeActorId(rawActorId: string | null | undefined): string {
  const normalized = String(rawActorId || 'anonymous').trim().toLowerCase();
  const salt = process.env.ML_PSEUDONYM_SALT || BOOT_PSEUDO_SALT;
  return `actor_${crypto.createHmac('sha256', salt).update(normalized).digest('hex').slice(0, 16)}`;
}

export function sanitizeQueryForMl(raw: string | null | undefined): string {
  const cleaned = String(raw || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[phone]')
    .replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}\b/gi, '[gstin]')
    .trim();
  return cleaned.slice(0, 240);
}

function buildInitialModuleMetadata(module: IndiqModuleId): ModuleMlModelMetadata {
  const reqs = MODULE_MIN_TRAINING_REQUIREMENTS[module];
  const meta = INDIQ_MODULE_META[module];
  return {
    module,
    modelName: `indiq-${module}-ranker`,
    taskType: reqs.taskType,
    modelVersion: null,
    previousVersion: null,
    status: 'awaiting_real_training_data',
    modelWeightsLoaded: false,
    datasetVersion: null,
    featureSchemaVersion: INDIQ_FEATURE_SCHEMA_VERSION,
    trainingSampleCount: 0,
    evalSampleCount: 0,
    artifactChecksum: null,
    trainedAt: null,
    lastInferenceAt: null,
    lastError: null,
    metrics: null,
    promotionEligible: false,
    notes: `${meta.code}: Awaiting at least ${reqs.minSamples} real labeled production outcomes (${reqs.minPositives}+ positive, ${reqs.minNegatives}+ negative). Demo events are excluded.`,
  };
}

export interface MlRegistryState {
  schemaVersion: string;
  updatedAt: string;
  modules: Record<IndiqModuleId, ModuleMlModelMetadata>;
}

interface InternalMonitoringState {
  latenciesMs: number[];
  totalInferences: number;
  fastapiMlInferences: number;
  deterministicFallbackInferences: number;
  serviceFailures: number;
  schemaValidationFailures: number;
  lastInferenceAt: string | null;
  lastFallbackReason: string | null;
  featureBaselineMeans: Record<string, { mean: number; count: number }>;
}

export class DurableMlStore {
  private readonly dataDir: string;
  private readonly eventsFile: string;
  private readonly registryFile: string;
  private readonly monitoringFile: string;
  private demoEvents: StructuredMlEvent[] = [];
  private registry: MlRegistryState;
  private monitoring: InternalMonitoringState;

  constructor(dataDirOverride?: string) {
    this.dataDir = resolveDataDir(dataDirOverride);
    this.eventsFile = path.join(this.dataDir, 'ml-events.ndjson');
    this.registryFile = path.join(this.dataDir, 'ml-registry.json');
    this.monitoringFile = path.join(this.dataDir, 'ml-monitoring.json');
    this.registry = this.loadRegistry();
    this.monitoring = this.loadMonitoring();
  }

  private ensureDir(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  private writeJsonAtomic(filePath: string, payload: unknown): void {
    this.ensureDir();
    const tmp = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomInt(100, 999)}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmp, filePath);
  }

  private buildDefaultRegistry(): MlRegistryState {
    const modules = {} as Record<IndiqModuleId, ModuleMlModelMetadata>;
    for (const mod of Object.keys(INDIQ_MODULE_META) as IndiqModuleId[]) {
      modules[mod] = buildInitialModuleMetadata(mod);
    }
    return {
      schemaVersion: INDIQ_FEATURE_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      modules,
    };
  }

  private loadRegistry(): MlRegistryState {
    const fallback = this.buildDefaultRegistry();
    try {
      if (!fs.existsSync(this.registryFile)) {
        this.writeJsonAtomic(this.registryFile, fallback);
        return fallback;
      }
      const parsed = JSON.parse(fs.readFileSync(this.registryFile, 'utf-8')) as Partial<MlRegistryState>;
      const merged = this.buildDefaultRegistry();
      if (parsed.modules) {
        for (const mod of Object.keys(merged.modules) as IndiqModuleId[]) {
          if (parsed.modules[mod]) {
            merged.modules[mod] = {
              ...merged.modules[mod],
              ...parsed.modules[mod],
              module: mod,
              featureSchemaVersion: parsed.modules[mod].featureSchemaVersion || INDIQ_FEATURE_SCHEMA_VERSION,
            };
          }
        }
      }
      merged.updatedAt = parsed.updatedAt || fallback.updatedAt;
      return merged;
    } catch {
      return fallback;
    }
  }

  private loadMonitoring(): InternalMonitoringState {
    const empty: InternalMonitoringState = {
      latenciesMs: [],
      totalInferences: 0,
      fastapiMlInferences: 0,
      deterministicFallbackInferences: 0,
      serviceFailures: 0,
      schemaValidationFailures: 0,
      lastInferenceAt: null,
      lastFallbackReason: null,
      featureBaselineMeans: {},
    };
    try {
      if (!fs.existsSync(this.monitoringFile)) {
        return empty;
      }
      const parsed = JSON.parse(fs.readFileSync(this.monitoringFile, 'utf-8')) as Partial<InternalMonitoringState>;
      return {
        ...empty,
        ...parsed,
        latenciesMs: Array.isArray(parsed.latenciesMs) ? parsed.latenciesMs.slice(-500) : [],
        featureBaselineMeans: parsed.featureBaselineMeans || {},
      };
    } catch {
      return empty;
    }
  }

  saveRegistry(): void {
    this.registry.updatedAt = new Date().toISOString();
    this.writeJsonAtomic(this.registryFile, this.registry);
  }

  saveMonitoring(): void {
    this.writeJsonAtomic(this.monitoringFile, {
      ...this.monitoring,
      latenciesMs: this.monitoring.latenciesMs.slice(-500),
    });
  }

  getRegistry(): MlRegistryState {
    this.registry = this.loadRegistry();
    return this.registry;
  }

  updateModuleMetadata(
    module: IndiqModuleId,
    updater: (prev: ModuleMlModelMetadata) => ModuleMlModelMetadata
  ): ModuleMlModelMetadata {
    const current = this.getRegistry();
    current.modules[module] = updater(current.modules[module]);
    this.registry = current;
    this.saveRegistry();
    return current.modules[module];
  }

  recordEvent(input: Omit<StructuredMlEvent, 'eventId' | 'schemaVersion' | 'createdAt'> & { eventId?: string; createdAt?: string }): StructuredMlEvent {
    const event: StructuredMlEvent = {
      ...input,
      eventId: input.eventId || `mle-${Date.now()}-${crypto.randomInt(1000, 9999)}`,
      schemaVersion: INDIQ_FEATURE_SCHEMA_VERSION,
      querySanitized: input.querySanitized ? sanitizeQueryForMl(input.querySanitized) : undefined,
      createdAt: input.createdAt || new Date().toISOString(),
    };

    if (event.isDemo) {
      this.demoEvents.unshift(event);
      if (this.demoEvents.length > 500) {
        this.demoEvents = this.demoEvents.slice(0, 500);
      }
      return event;
    }

    this.ensureDir();
    fs.appendFileSync(this.eventsFile, `${JSON.stringify(event)}\n`, 'utf-8');
    return event;
  }

  readProductionEvents(options?: { module?: IndiqModuleId; includeExpired?: boolean }): StructuredMlEvent[] {
    if (!fs.existsSync(this.eventsFile)) return [];
    const cutoffMs = Date.now() - RETENTION_DAYS * 86_400_000;
    const raw = fs.readFileSync(this.eventsFile, 'utf-8');
    const out: StructuredMlEvent[] = [];
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed) as StructuredMlEvent;
        if (parsed.isDemo) continue; // Strict production isolation invariant
        if (!options?.includeExpired && Date.parse(parsed.createdAt) < cutoffMs) continue;
        if (options?.module && parsed.module !== options.module) continue;
        out.push(parsed);
      } catch {
        // Ignore malformed tail line safely
      }
    }
    return out;
  }

  readDemoEvents(module?: IndiqModuleId): StructuredMlEvent[] {
    return module ? this.demoEvents.filter((e) => e.module === module) : [...this.demoEvents];
  }

  clearDemoEvents(): void {
    this.demoEvents = [];
  }

  recordInferenceTelemetry(params: {
    module: IndiqModuleId;
    backendUsed: MlBackendType;
    latencyMs: number;
    fallbackReason?: string | null;
    serviceFailure?: boolean;
    schemaError?: boolean;
    features?: Record<string, number>;
  }): void {
    const now = new Date().toISOString();
    this.monitoring.totalInferences += 1;
    if (params.backendUsed === 'fastapi_ml') {
      this.monitoring.fastapiMlInferences += 1;
    } else {
      this.monitoring.deterministicFallbackInferences += 1;
    }
    if (params.serviceFailure) {
      this.monitoring.serviceFailures += 1;
    }
    if (params.schemaError) {
      this.monitoring.schemaValidationFailures += 1;
    }
    if (params.fallbackReason) {
      this.monitoring.lastFallbackReason = params.fallbackReason;
    }
    if (Number.isFinite(params.latencyMs)) {
      this.monitoring.latenciesMs.push(Math.max(0, Math.round(params.latencyMs)));
      if (this.monitoring.latenciesMs.length > 500) {
        this.monitoring.latenciesMs = this.monitoring.latenciesMs.slice(-500);
      }
    }
    this.monitoring.lastInferenceAt = now;

    if (params.features) {
      for (const [k, v] of Object.entries(params.features)) {
        if (typeof v !== 'number' || !Number.isFinite(v)) continue;
        const key = `${params.module}:${k}`;
        const prev = this.monitoring.featureBaselineMeans[key];
        if (!prev) {
          this.monitoring.featureBaselineMeans[key] = { mean: v, count: 1 };
        } else {
          const nextCount = Math.min(10000, prev.count + 1);
          const nextMean = prev.mean + (v - prev.mean) / nextCount;
          this.monitoring.featureBaselineMeans[key] = { mean: Number(nextMean.toFixed(6)), count: nextCount };
        }
      }
    }

    this.updateModuleMetadata(params.module, (prev) => ({
      ...prev,
      lastInferenceAt: now,
    }));
    this.saveMonitoring();
  }

  computeDatasetReadiness(module: IndiqModuleId): MlDatasetReadinessReport {
    const reqs = MODULE_MIN_TRAINING_REQUIREMENTS[module];
    const prodEvents = this.readProductionEvents({ module });
    const demoEventsExcluded = this.demoEvents.filter((e) => e.module === module).length;

    // Deduplicate labeled outcome records by groupId + supplierId + eventType
    const dedupMap = new Map<string, StructuredMlEvent>();
    for (const ev of prodEvents) {
      const key = `${ev.groupId}:${ev.supplierId || 'none'}:${ev.eventCategory}:${ev.eventType}`;
      dedupMap.set(key, ev);
    }

    let positiveSamples = 0;
    let negativeSamples = 0;
    let pendingOutcomeSamples = 0;
    const groups = new Set<string>();

    for (const ev of dedupMap.values()) {
      if (ev.outcomeStatus === 'positive') {
        positiveSamples += 1;
        groups.add(ev.groupId);
      } else if (
        ev.outcomeStatus === 'negative' ||
        ev.outcomeStatus === 'cancelled' ||
        ev.outcomeStatus === 'disputed'
      ) {
        negativeSamples += 1;
        groups.add(ev.groupId);
      } else {
        pendingOutcomeSamples += 1;
      }
    }

    const labeledSamples = positiveSamples + negativeSamples;
    const warnings: string[] = [];

    if (labeledSamples === 0) {
      warnings.push('No labeled production outcome records captured yet.');
    } else {
      if (labeledSamples < reqs.minSamples) {
        warnings.push(`Need at least ${reqs.minSamples} labeled outcomes (currently ${labeledSamples}).`);
      }
      if (positiveSamples < reqs.minPositives) {
        warnings.push(`Need >= ${reqs.minPositives} positive outcomes (currently ${positiveSamples}).`);
      }
      if (negativeSamples < reqs.minNegatives) {
        warnings.push(`Need >= ${reqs.minNegatives} explicit negative/rejected/cancelled outcomes (currently ${negativeSamples}).`);
      }
      if (groups.size < reqs.minGroups) {
        warnings.push(`Need >= ${reqs.minGroups} distinct RFQ/order groups for leakage-safe splitting (currently ${groups.size}).`);
      }
    }

    const readyForTraining =
      labeledSamples >= reqs.minSamples &&
      positiveSamples >= reqs.minPositives &&
      negativeSamples >= reqs.minNegatives &&
      groups.size >= reqs.minGroups;

    const status: MlLifecycleState =
      labeledSamples === 0
        ? 'awaiting_real_training_data'
        : readyForTraining
          ? 'dataset_ready'
          : 'insufficient_training_data';

    return {
      module,
      totalProductionEvents: prodEvents.length,
      totalDemoEventsExcluded: demoEventsExcluded,
      labeledSamples,
      positiveSamples,
      negativeSamples,
      pendingOutcomeSamples,
      uniqueGroups: groups.size,
      minRequiredSamples: reqs.minSamples,
      minRequiredPositives: reqs.minPositives,
      minRequiredNegatives: reqs.minNegatives,
      readyForTraining,
      status,
      warnings,
      checkedAt: new Date().toISOString(),
    };
  }

  exportEligibleLabeledDataset(module: IndiqModuleId): {
    readiness: MlDatasetReadinessReport;
    records: Array<{
      eventId: string;
      groupId: string;
      module: IndiqModuleId;
      supplierId: string | null;
      label: 0 | 1;
      numericOutcome: number | null;
      features: Record<string, number>;
      createdAt: string;
    }>;
  } {
    const readiness = this.computeDatasetReadiness(module);
    const prodEvents = this.readProductionEvents({ module });
    const dedup = new Map<string, StructuredMlEvent>();

    for (const ev of prodEvents) {
      if (ev.outcomeStatus === 'pending_outcome') continue;
      if (!ev.features || Object.keys(ev.features).length === 0) continue;
      const key = `${ev.groupId}:${ev.supplierId || 'none'}`;
      dedup.set(key, ev);
    }

    const records = Array.from(dedup.values())
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((ev) => ({
        eventId: ev.eventId,
        groupId: ev.groupId,
        module: ev.module,
        supplierId: ev.supplierId || null,
        label: (ev.outcomeStatus === 'positive' ? 1 : 0) as 0 | 1,
        numericOutcome: typeof ev.numericOutcome === 'number' ? ev.numericOutcome : null,
        features: ev.features || {},
        createdAt: ev.createdAt,
      }));

    return { readiness, records };
  }

  getMonitoringSnapshot(): MlMonitoringSnapshot {
    const lats = [...this.monitoring.latenciesMs].sort((a, b) => a - b);
    const meanLatencyMs =
      lats.length > 0 ? Number((lats.reduce((s, n) => s + n, 0) / lats.length).toFixed(1)) : null;
    const p95LatencyMs =
      lats.length > 0 ? lats[Math.min(lats.length - 1, Math.floor(lats.length * 0.95))] : null;

    const prodEvents = this.readProductionEvents();
    const driftIndicators: MlMonitoringSnapshot['driftIndicators'] = [];

    for (const mod of Object.keys(INDIQ_MODULE_META) as IndiqModuleId[]) {
      const recentWithFeatures = prodEvents.filter(
        (e) => e.module === mod && e.features && typeof e.features.deterministic_score_norm === 'number'
      );
      const key = `${mod}:deterministic_score_norm`;
      const baseline = this.monitoring.featureBaselineMeans[key];
      if (!baseline || baseline.count < 10 || recentWithFeatures.length < 5) {
        driftIndicators.push({
          module: mod,
          featureName: 'deterministic_score_norm',
          baselineMean: baseline ? Number(baseline.mean.toFixed(3)) : null,
          recentMean: null,
          driftRatio: null,
          status: 'insufficient_baseline',
        });
      } else {
        const tail = recentWithFeatures.slice(-20);
        const recentMean =
          tail.reduce((s, e) => s + (e.features?.deterministic_score_norm ?? 0), 0) / tail.length;
        const diff = Math.abs(recentMean - baseline.mean);
        const driftRatio = baseline.mean > 0 ? Number((diff / baseline.mean).toFixed(3)) : 0;
        driftIndicators.push({
          module: mod,
          featureName: 'deterministic_score_norm',
          baselineMean: Number(baseline.mean.toFixed(3)),
          recentMean: Number(recentMean.toFixed(3)),
          driftRatio,
          status: driftRatio > 0.25 ? 'drift_detected' : driftRatio > 0.12 ? 'watch' : 'stable',
        });
      }
    }

    return {
      totalInferences: this.monitoring.totalInferences,
      fastapiMlInferences: this.monitoring.fastapiMlInferences,
      deterministicFallbackInferences: this.monitoring.deterministicFallbackInferences,
      serviceFailures: this.monitoring.serviceFailures,
      schemaValidationFailures: this.monitoring.schemaValidationFailures,
      meanLatencyMs,
      p95LatencyMs,
      lastInferenceAt: this.monitoring.lastInferenceAt,
      lastFallbackReason: this.monitoring.lastFallbackReason,
      driftIndicators,
    };
  }

  getDataSummary(): {
    productionEventsTotal: number;
    demoEventsIsolated: number;
    labeledOutcomesTotal: number;
    pendingOutcomesTotal: number;
    eventsByCategory: Record<MlEventCategory, number>;
    retentionDays: number;
    piiMinimized: boolean;
  } {
    const prod = this.readProductionEvents();
    const eventsByCategory: Record<MlEventCategory, number> = {
      search: 0,
      rfq: 0,
      quotation: 0,
      transaction: 0,
      module_outcome: 0,
    };
    let labeledOutcomesTotal = 0;
    let pendingOutcomesTotal = 0;

    for (const ev of prod) {
      eventsByCategory[ev.eventCategory] = (eventsByCategory[ev.eventCategory] || 0) + 1;
      if (ev.outcomeStatus === 'pending_outcome') {
        pendingOutcomesTotal += 1;
      } else {
        labeledOutcomesTotal += 1;
      }
    }

    return {
      productionEventsTotal: prod.length,
      demoEventsIsolated: this.demoEvents.length,
      labeledOutcomesTotal,
      pendingOutcomesTotal,
      eventsByCategory,
      retentionDays: RETENTION_DAYS,
      piiMinimized: true,
    };
  }
}

export const mlEventStore = new DurableMlStore();
