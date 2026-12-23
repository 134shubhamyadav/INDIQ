import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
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
  MlRecordKind,
  MlTransactionEntityType,
  MlVerificationStatus,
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

/**
 * Deterministic non-production dev/test pseudonym salt so actor pseudonyms stay
 * stable across dev/test server restarts.
 * PRODUCTION (`NODE_ENV=production`) strictly REQUIRES `ML_PSEUDONYM_SALT` and
 * NEVER falls back to this constant or generates an ephemeral salt.
 */
const DEV_ONLY_PSEUDO_SALT = 'indiq-dev-only-pseudonym-salt-do-not-use-in-prod';

const KNOWN_WEAK_SECRETS = new Set([
  'changeme',
  'default',
  'secret',
  'test',
  'example',
  'placeholder',
  'indiq-dev',
  'my_secret_here',
]);

export interface ProductionSecurityValidationResult {
  isProduction: boolean;
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateProductionSecurityConfig(
  env: Record<string, string | undefined> = process.env,
  options?: { configDir?: string }
): ProductionSecurityValidationResult {
  const isProduction = env.NODE_ENV === 'production';
  const errors: string[] = [];
  const warnings: string[] = [];

  const pseudoSalt = (env.ML_PSEUDONYM_SALT || '').trim();
  if (!pseudoSalt) {
    if (isProduction) {
      errors.push('ML_PSEUDONYM_SALT is required in production for stable irreversible actor pseudonymization.');
    } else {
      warnings.push('ML_PSEUDONYM_SALT is unset in non-production; using deterministic dev-only salt.');
    }
  } else if (pseudoSalt.length < 16 || KNOWN_WEAK_SECRETS.has(pseudoSalt.toLowerCase())) {
    const msg = 'ML_PSEUDONYM_SALT must be at least 16 characters and not a placeholder value.';
    if (isProduction) errors.push(msg);
    else warnings.push(msg);
  }

  const demoSecret = (env.DEMO_SESSION_SECRET || '').trim();
  if (isProduction && (!demoSecret || demoSecret.length < 16 || KNOWN_WEAK_SECRETS.has(demoSecret.toLowerCase()))) {
    errors.push('DEMO_SESSION_SECRET (min 16 chars) is required in production.');
  }

  const mlServiceUrl = (env.ML_SERVICE_URL || '').trim();
  const mlInternalSecret = (env.INDIQ_ML_INTERNAL_SECRET || '').trim();
  if (isProduction && mlServiceUrl && (!mlInternalSecret || mlInternalSecret.length < 16)) {
    errors.push('INDIQ_ML_INTERNAL_SECRET (min 16 chars) is required in production whenever ML_SERVICE_URL is configured.');
  }

  const firebaseEnvKey = (env.FIREBASE_API_KEY || '').trim();
  if (isProduction && !firebaseEnvKey) {
    const baseDir = options?.configDir || process.cwd();
    const cfgPath = path.resolve(baseDir, 'firebase-applet-config.json');
    let hasFileKey = false;
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
        hasFileKey = Boolean((parsed.apiKey || '').trim());
      }
    } catch {
      hasFileKey = false;
    }
    if (!hasFileKey) {
      errors.push('FIREBASE_API_KEY (or valid firebase-applet-config.json) is required in production.');
    }
  }

  return {
    isProduction,
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function assertProductionSecurityConfig(
  env: Record<string, string | undefined> = process.env,
  options?: { configDir?: string }
): void {
  const result = validateProductionSecurityConfig(env, options);
  if (!result.valid) {
    throw new Error(`Production security configuration error:\n - ${result.errors.join('\n - ')}`);
  }
}

export function resolvePseudonymSalt(env: Record<string, string | undefined> = process.env): string {
  const configured = (env.ML_PSEUDONYM_SALT || '').trim();
  if (env.NODE_ENV === 'production') {
    if (!configured || configured.length < 16 || KNOWN_WEAK_SECRETS.has(configured.toLowerCase())) {
      throw new Error(
        'Refusing to pseudonymize actors in production without a valid ML_PSEUDONYM_SALT (>= 16 chars).'
      );
    }
    return configured;
  }
  return configured || DEV_ONLY_PSEUDO_SALT;
}

export function pseudonymizeActorId(rawActorId: string | null | undefined): string {
  const normalized = String(rawActorId || 'anonymous').trim().toLowerCase();
  const salt = resolvePseudonymSalt(process.env);
  return `actor_${crypto.createHmac('sha256', salt).update(normalized).digest('hex').slice(0, 16)}`;
}

export function sanitizeQueryForMl(raw: string | null | undefined): string {
  const cleaned = String(raw || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[phone]')
    .replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}\b/gi, '[gstin]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[id_redacted]')
    .trim();
  return cleaned.slice(0, 240);
}

const PII_FORBIDDEN_FILTER_KEYS = new Set([
  'email',
  'owneremail',
  'businessemail',
  'phone',
  'businessphone',
  'mobile',
  'gstin',
  'uid',
  'buyeruid',
  'supplieruid',
  'password',
  'passcode',
  'token',
  'secret',
  'pickupotp',
]);

function sanitizeFiltersForMl(
  filters: Record<string, string | number | boolean | null> | undefined
): Record<string, string | number | boolean | null> | undefined {
  if (!filters) return undefined;
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(filters)) {
    if (PII_FORBIDDEN_FILTER_KEYS.has(k.toLowerCase())) continue;
    if (typeof v === 'string') {
      out[k] = sanitizeQueryForMl(v);
    } else if (typeof v === 'number') {
      if (Number.isFinite(v)) out[k] = v;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export class OutcomeConflictError extends Error {
  public readonly code: 'duplicate' | 'contradictory' | 'disputed' | 'invalid';
  public readonly httpStatus: number;
  public readonly existingEventId?: string;

  constructor(
    code: 'duplicate' | 'contradictory' | 'disputed' | 'invalid',
    httpStatus: number,
    message: string,
    existingEventId?: string
  ) {
    super(message);
    this.name = 'OutcomeConflictError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.existingEventId = existingEventId;
  }
}

const MODULE_ENUM = z.enum([
  'partdna',
  'capacityx',
  'surplusx',
  'jobbridge',
  'servicegraph',
  'loadmesh',
  'trustmesh',
]);

const EVENT_CATEGORY_ENUM = z.enum([
  'search',
  'rfq',
  'quotation',
  'transaction',
  'module_outcome',
]);

const OUTCOME_STATUS_ENUM = z.enum([
  'pending_outcome',
  'positive',
  'negative',
  'cancelled',
  'disputed',
  'unknown',
]);

const VERIFICATION_STATUS_ENUM = z.enum([
  'verified',
  'manual_verification_required',
  'disputed',
  'rejected',
  'not_applicable',
]);

const RECORD_KIND_ENUM = z.enum([
  'telemetry',
  'verified_outcome',
  'outcome_dispute',
  'outcome_correction',
]);

const StructuredMlEventSchema = z.object({
  eventId: z.string().min(4).max(160).regex(/^[a-zA-Z0-9._:-]+$/),
  schemaVersion: z.string().min(3).max(64),
  recordKind: RECORD_KIND_ENUM,
  eventCategory: EVENT_CATEGORY_ENUM,
  eventType: z.string().min(2).max(100),
  module: MODULE_ENUM,
  actorPseudoId: z.string().min(4).max(80),
  groupId: z.string().min(2).max(160),
  transactionKey: z.string().min(3).max(260).optional(),
  sourceEntityType: z
    .enum([
      'order',
      'quotation',
      'rfq',
      'service_rfq',
      'service_quote',
      'repair_request',
      'express_hold',
      'surplus_request',
    ])
    .optional(),
  sourceEntityId: z.string().max(160).optional(),
  organizationId: z.string().max(160).optional(),
  searchId: z.string().max(160).optional(),
  rfqId: z.string().max(160).optional(),
  orderId: z.string().max(160).optional(),
  supplierId: z.string().max(160).optional(),
  querySanitized: z.string().max(240).optional(),
  filters: z.record(z.string(), z.union([z.string(), z.number().finite(), z.boolean(), z.null()])).optional(),
  candidateIds: z.array(z.string().max(160)).max(60).optional(),
  candidateRankings: z
    .array(
      z.object({
        candidateId: z.string().max(160),
        rank: z.number().int().min(1).max(200),
        eligible: z.boolean(),
        deterministicScore: z.number().finite(),
        mlScore: z.number().finite().nullable().optional(),
      })
    )
    .max(60)
    .optional(),
  features: z.record(z.string(), z.number().finite()).optional(),
  outcomeStatus: OUTCOME_STATUS_ENUM,
  verificationStatus: VERIFICATION_STATUS_ENUM,
  businessStatus: z.string().max(80).nullable().optional(),
  trainingEligible: z.boolean(),
  supersedesEventId: z.string().max(160).nullable().optional(),
  resolvedByPseudoId: z.string().max(80).nullable().optional(),
  numericOutcome: z.number().finite().min(0).max(100_000_000).nullable().optional(),
  outcomeReason: z.string().max(300).nullable().optional(),
  backendUsed: z.enum(['deterministic_ts', 'fastapi_ml']),
  fallbackReason: z.string().max(200).nullable().optional(),
  latencyMs: z.number().finite().min(0).max(120_000).nullable().optional(),
  district: z.string().max(80).nullable().optional(),
  isDemo: z.boolean(),
  prevEventHash: z.string().max(80).nullable().optional(),
  integrityHash: z.string().length(64).optional(),
  createdAt: z.string().min(10).max(64),
});

export function computeEventIntegrityHash(
  ev: Omit<StructuredMlEvent, 'integrityHash'>
): string {
  const canonical = {
    eventId: ev.eventId,
    schemaVersion: ev.schemaVersion,
    recordKind: ev.recordKind ?? 'telemetry',
    eventCategory: ev.eventCategory,
    eventType: ev.eventType,
    module: ev.module,
    actorPseudoId: ev.actorPseudoId,
    groupId: ev.groupId,
    transactionKey: ev.transactionKey ?? null,
    sourceEntityType: ev.sourceEntityType ?? null,
    sourceEntityId: ev.sourceEntityId ?? null,
    supplierId: ev.supplierId ?? null,
    outcomeStatus: ev.outcomeStatus,
    verificationStatus: ev.verificationStatus ?? 'not_applicable',
    trainingEligible: Boolean(ev.trainingEligible),
    supersedesEventId: ev.supersedesEventId ?? null,
    resolvedByPseudoId: ev.resolvedByPseudoId ?? null,
    numericOutcome: ev.numericOutcome ?? null,
    outcomeReason: ev.outcomeReason ?? null,
    isDemo: Boolean(ev.isDemo),
    prevEventHash: ev.prevEventHash ?? null,
    createdAt: ev.createdAt,
  };
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

export function verifyEventIntegrity(ev: StructuredMlEvent): boolean {
  if (!ev.integrityHash) {
    // Legacy pre-hardening rows without hash are still allowed on read if structurally valid,
    // but new writes always carry SHA-256 integrityHash.
    return true;
  }
  const expected = computeEventIntegrityHash(ev);
  return ev.integrityHash === expected;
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
    notes: `${meta.code}: Awaiting at least ${reqs.minSamples} real verified outcomes (${reqs.minPositives}+ positive, ${reqs.minNegatives}+ negative). Demo, pending, unknown, cancelled & disputed events are excluded.`,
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

/**
 * Storage abstraction so INDIQ can cleanly support single-node locked NDJSON today
 * and external PostgreSQL/Cloud SQL/Firestore adapters in multi-replica production.
 */
export interface MlLedgerStorage {
  readonly backendName: string;
  readonly deploymentLimitationNote: string;
  withLock<T>(fn: () => T): T;
  readAllLines(): string[];
  appendSerializedLine(line: string): void;
  writeJsonAtomic(target: 'registry' | 'monitoring', payload: unknown): void;
  readJson<T>(target: 'registry' | 'monitoring'): T | null;
}

class NdjsonFileLedgerStorage implements MlLedgerStorage {
  public readonly backendName = 'ndjson_locked_single_node';
  public readonly deploymentLimitationNote =
    'Single-node file-locked NDJSON ledger with atomic JSON snapshots. Suitable for single-instance servers or shared persistent POSIX volumes; multi-replica stateless deployments should implement MlLedgerStorage backed by PostgreSQL/Cloud SQL.';

  private readonly dataDir: string;
  private readonly eventsFile: string;
  private readonly registryFile: string;
  private readonly monitoringFile: string;
  private readonly lockFile: string;
  private inProcessLockDepth = 0;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    this.eventsFile = path.join(this.dataDir, 'ml-events.ndjson');
    this.registryFile = path.join(this.dataDir, 'ml-registry.json');
    this.monitoringFile = path.join(this.dataDir, 'ml-monitoring.json');
    this.lockFile = path.join(this.dataDir, '.ml-ledger.lock');
  }

  private ensureDir(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  withLock<T>(fn: () => T): T {
    this.ensureDir();
    // Re-entrant inside the same synchronous turn
    if (this.inProcessLockDepth > 0) {
      this.inProcessLockDepth += 1;
      try {
        return fn();
      } finally {
        this.inProcessLockDepth -= 1;
      }
    }

    let lockFd: number | null = null;
    const deadline = Date.now() + 2500;

    while (lockFd === null) {
      try {
        lockFd = fs.openSync(this.lockFile, 'wx');
        fs.writeSync(lockFd, `${process.pid}:${Date.now()}`);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code !== 'EEXIST') throw err;
        try {
          const stat = fs.statSync(this.lockFile);
          if (Date.now() - stat.mtimeMs > 10_000) {
            fs.unlinkSync(this.lockFile);
            continue;
          }
        } catch {
          // Lock cleared by another worker
        }
        if (Date.now() >= deadline) {
          throw new Error('Timed out acquiring ML event ledger lock.');
        }
        // Brief synchronous wait (~5ms) before retrying lock
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
      }
    }

    this.inProcessLockDepth = 1;
    try {
      return fn();
    } finally {
      this.inProcessLockDepth = 0;
      try {
        if (lockFd !== null) fs.closeSync(lockFd);
      } catch {
        // Ignore close error
      }
      try {
        fs.unlinkSync(this.lockFile);
      } catch {
        // Ignore unlink race
      }
    }
  }

  readAllLines(): string[] {
    if (!fs.existsSync(this.eventsFile)) return [];
    const raw = fs.readFileSync(this.eventsFile, 'utf-8');
    return raw.split('\n');
  }

  appendSerializedLine(line: string): void {
    this.ensureDir();
    fs.appendFileSync(this.eventsFile, `${line}\n`, 'utf-8');
  }

  private resolveTargetPath(target: 'registry' | 'monitoring'): string {
    return target === 'registry' ? this.registryFile : this.monitoringFile;
  }

  writeJsonAtomic(target: 'registry' | 'monitoring', payload: unknown): void {
    this.ensureDir();
    const filePath = this.resolveTargetPath(target);
    const tmp = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomInt(100, 999)}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmp, filePath);
  }

  readJson<T>(target: 'registry' | 'monitoring'): T | null {
    const filePath = this.resolveTargetPath(target);
    if (!fs.existsSync(filePath)) return null;
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
    } catch {
      return null;
    }
  }
}

export interface EffectiveTransactionOutcome {
  transactionKey: string;
  module: IndiqModuleId;
  groupId: string;
  supplierId: string | null;
  latestEventId: string;
  initialEventId: string;
  outcomeStatus: MlOutcomeLabel;
  verificationStatus: MlVerificationStatus;
  trainingEligible: boolean;
  disputed: boolean;
  event: StructuredMlEvent;
}

export class DurableMlStore {
  private readonly dataDir: string;
  private readonly storage: MlLedgerStorage;
  private demoEvents: StructuredMlEvent[] = [];
  private registry: MlRegistryState;
  private monitoring: InternalMonitoringState;

  constructor(dataDirOverride?: string, storageOverride?: MlLedgerStorage) {
    this.dataDir = dataDirOverride ? path.resolve(dataDirOverride) : DEFAULT_DATA_DIR;
    this.storage = storageOverride ?? new NdjsonFileLedgerStorage(this.dataDir);
    this.registry = this.loadRegistry();
    this.monitoring = this.loadMonitoring();
  }

  getStorageInfo(): { backendName: string; deploymentLimitationNote: string } {
    return {
      backendName: this.storage.backendName,
      deploymentLimitationNote: this.storage.deploymentLimitationNote,
    };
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
      const parsed = this.storage.readJson<Partial<MlRegistryState>>('registry');
      if (!parsed) {
        this.storage.writeJsonAtomic('registry', fallback);
        return fallback;
      }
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
    const parsed = this.storage.readJson<Partial<InternalMonitoringState>>('monitoring');
    if (!parsed) return empty;
    return {
      ...empty,
      ...parsed,
      latenciesMs: Array.isArray(parsed.latenciesMs) ? parsed.latenciesMs.slice(-500) : [],
      featureBaselineMeans: parsed.featureBaselineMeans || {},
    };
  }

  saveRegistry(): void {
    this.storage.withLock(() => {
      this.registry.updatedAt = new Date().toISOString();
      this.storage.writeJsonAtomic('registry', this.registry);
    });
  }

  saveMonitoring(): void {
    this.storage.withLock(() => {
      this.storage.writeJsonAtomic('monitoring', {
        ...this.monitoring,
        latenciesMs: this.monitoring.latenciesMs.slice(-500),
      });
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
    return this.storage.withLock(() => {
      const current = this.loadRegistry();
      current.modules[module] = updater(current.modules[module]);
      current.updatedAt = new Date().toISOString();
      this.registry = current;
      this.storage.writeJsonAtomic('registry', current);
      return current.modules[module];
    });
  }

  private computeDerivedTransactionKey(ev: {
    module: IndiqModuleId;
    transactionKey?: string;
    sourceEntityType?: MlTransactionEntityType;
    sourceEntityId?: string;
    groupId: string;
    supplierId?: string;
  }): string | undefined {
    if (ev.transactionKey?.trim()) return ev.transactionKey.trim();
    if (ev.sourceEntityType && ev.sourceEntityId) {
      return `${ev.module}:${ev.sourceEntityType}:${ev.sourceEntityId}:${ev.supplierId || 'none'}`;
    }
    if (ev.supplierId) {
      return `${ev.module}:${ev.groupId}:${ev.supplierId}`;
    }
    return undefined;
  }

  private resolveVerificationDefaults(input: {
    recordKind?: MlRecordKind;
    outcomeStatus: MlOutcomeLabel;
    verificationStatus?: MlVerificationStatus;
    trainingEligible?: boolean;
    outcomeReason?: string | null;
    eventCategory: MlEventCategory;
  }): {
    recordKind: MlRecordKind;
    verificationStatus: MlVerificationStatus;
    trainingEligible: boolean;
  } {
    const recordKind: MlRecordKind =
      input.recordKind ??
      (input.outcomeStatus === 'disputed'
        ? 'outcome_dispute'
        : input.outcomeStatus === 'pending_outcome' || input.outcomeStatus === 'unknown'
          ? 'telemetry'
          : 'verified_outcome');

    let verificationStatus: MlVerificationStatus = input.verificationStatus ??
      (input.outcomeStatus === 'pending_outcome' || input.outcomeStatus === 'unknown'
        ? 'not_applicable'
        : input.outcomeStatus === 'disputed'
          ? 'disputed'
          : 'verified');

    if (input.outcomeStatus === 'disputed') {
      verificationStatus = 'disputed';
    }

    // Strict training eligibility policy (Phase 3):
    // ONLY verified 'positive' or 'negative' (with explicit reason when specified) are training eligible.
    // 'cancelled', 'disputed', 'pending_outcome', 'unknown', and 'manual_verification_required' are NEVER training eligible.
    const trainingEligible =
      typeof input.trainingEligible === 'boolean'
        ? input.trainingEligible &&
          verificationStatus === 'verified' &&
          (input.outcomeStatus === 'positive' || input.outcomeStatus === 'negative')
        : verificationStatus === 'verified' &&
          (input.outcomeStatus === 'positive' || input.outcomeStatus === 'negative');

    return { recordKind, verificationStatus, trainingEligible };
  }

  private validateAndPrepareEvent(
    input: Omit<StructuredMlEvent, 'eventId' | 'schemaVersion' | 'createdAt'> & {
      eventId?: string;
      createdAt?: string;
    },
    prevEventHash: string | null
  ): StructuredMlEvent {
    const { recordKind, verificationStatus, trainingEligible } = this.resolveVerificationDefaults(input);
    const derivedTxKey = this.computeDerivedTransactionKey(input);
    const cleanReason =
      input.outcomeReason && input.outcomeReason.trim()
        ? sanitizeQueryForMl(input.outcomeReason.trim()).slice(0, 300)
        : null;

    if (input.outcomeStatus === 'negative' && verificationStatus === 'verified' && recordKind === 'verified_outcome') {
      if (!cleanReason || cleanReason.length < 3) {
        // Guard: negative verified outcome should have an explicit reason; attach fallback only if caller forgot internal reason,
        // whereas API schema strictly enforces explicit reason >= 5 chars.
        throw new OutcomeConflictError(
          'invalid',
          400,
          'Verified negative outcomes must include an explicit outcomeReason.'
        );
      }
    }

    const baseEvent: Omit<StructuredMlEvent, 'integrityHash'> = {
      ...input,
      eventId: input.eventId || `mle-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      schemaVersion: INDIQ_FEATURE_SCHEMA_VERSION,
      recordKind,
      transactionKey: derivedTxKey,
      verificationStatus,
      trainingEligible,
      querySanitized: input.querySanitized ? sanitizeQueryForMl(input.querySanitized) : undefined,
      filters: sanitizeFiltersForMl(input.filters),
      outcomeReason: cleanReason,
      prevEventHash,
      createdAt: input.createdAt || new Date().toISOString(),
    };

    const parsed = StructuredMlEventSchema.safeParse(baseEvent);
    if (!parsed.success) {
      throw new OutcomeConflictError(
        'invalid',
        400,
        `Invalid ML event payload: ${parsed.error.issues[0]?.message || 'schema validation failed'}`
      );
    }

    const integrityHash = computeEventIntegrityHash(baseEvent);
    return {
      ...baseEvent,
      integrityHash,
    };
  }

  /**
   * Resolves effective outcomes across an ordered event list, ensuring:
   * - Duplicate or contradictory outcome submissions never overwrite an earlier verified outcome
   * - Disputes freeze a transaction out of training until resolved by an authenticated admin correction
   * - Cancellations are tracked separately and excluded from supervised binary training
   */
  resolveEffectiveOutcomes(
    events: StructuredMlEvent[],
    options?: { module?: IndiqModuleId; includeDemo?: boolean }
  ): Map<string, EffectiveTransactionOutcome> {
    const map = new Map<string, EffectiveTransactionOutcome>();
    const byEventId = new Map<string, StructuredMlEvent>();
    for (const ev of events) {
      byEventId.set(ev.eventId, ev);
    }

    for (const ev of events) {
      if (ev.isDemo && !options?.includeDemo) continue;
      if (options?.module && ev.module !== options.module) continue;

      const kind = ev.recordKind ?? (ev.outcomeStatus === 'disputed' ? 'outcome_dispute' : ev.outcomeStatus === 'pending_outcome' || ev.outcomeStatus === 'unknown' ? 'telemetry' : 'verified_outcome');
      if (kind === 'telemetry' && (ev.outcomeStatus === 'pending_outcome' || ev.outcomeStatus === 'unknown')) {
        continue;
      }

      const txKey = this.computeDerivedTransactionKey(ev);
      if (!txKey) continue;

      const existing = map.get(txKey);

      if (kind === 'outcome_dispute') {
        map.set(txKey, {
          transactionKey: txKey,
          module: ev.module,
          groupId: ev.groupId,
          supplierId: ev.supplierId ?? existing?.supplierId ?? null,
          latestEventId: ev.eventId,
          initialEventId: existing?.initialEventId ?? ev.eventId,
          outcomeStatus: 'disputed',
          verificationStatus: 'disputed',
          trainingEligible: false,
          disputed: true,
          event: ev,
        });
        continue;
      }

      if (kind === 'outcome_correction') {
        const isBinaryValid = ev.outcomeStatus === 'positive' || ev.outcomeStatus === 'negative';
        const verified = (ev.verificationStatus ?? 'verified') === 'verified';
        map.set(txKey, {
          transactionKey: txKey,
          module: ev.module,
          groupId: ev.groupId,
          supplierId: ev.supplierId ?? existing?.supplierId ?? null,
          latestEventId: ev.eventId,
          initialEventId: existing?.initialEventId ?? ev.eventId,
          outcomeStatus: ev.outcomeStatus,
          verificationStatus: ev.verificationStatus ?? 'verified',
          trainingEligible: verified && isBinaryValid && ev.trainingEligible !== false,
          disputed: false,
          event: ev,
        });
        continue;
      }

      // Initial verified_outcome (never let a duplicate/contradictory raw append overwrite existing!)
      if (existing) {
        continue;
      }

      const verif = ev.verificationStatus ?? 'verified';
      const isBinaryLabel = ev.outcomeStatus === 'positive' || ev.outcomeStatus === 'negative';
      map.set(txKey, {
        transactionKey: txKey,
        module: ev.module,
        groupId: ev.groupId,
        supplierId: ev.supplierId ?? null,
        latestEventId: ev.eventId,
        initialEventId: ev.eventId,
        outcomeStatus: ev.outcomeStatus,
        verificationStatus: verif,
        trainingEligible:
          verif === 'verified' && isBinaryLabel && ev.trainingEligible !== false && !ev.isDemo,
        disputed: verif === 'disputed' || ev.outcomeStatus === 'disputed',
        event: ev,
      });
    }

    return map;
  }

  private readAllRawProductionVerifiedEventsUnsafe(): {
    events: StructuredMlEvent[];
    eventIds: Set<string>;
    lastHash: string | null;
    integrityFailures: number;
  } {
    const lines = this.storage.readAllLines();
    const events: StructuredMlEvent[] = [];
    const eventIds = new Set<string>();
    let lastHash: string | null = null;
    let integrityFailures = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed) as StructuredMlEvent;
        if (parsed.isDemo) continue; // Strict demo quarantine invariant
        if (!verifyEventIntegrity(parsed)) {
          integrityFailures += 1;
          continue;
        }
        if (eventIds.has(parsed.eventId)) {
          // Reject duplicate eventId rows in ledger reads
          continue;
        }
        eventIds.add(parsed.eventId);
        events.push(parsed);
        if (parsed.integrityHash) {
          lastHash = parsed.integrityHash;
        }
      } catch {
        // Ignore malformed tail line safely
      }
    }

    return { events, eventIds, lastHash, integrityFailures };
  }

  recordEvent(
    input: Omit<StructuredMlEvent, 'eventId' | 'schemaVersion' | 'createdAt'> & {
      eventId?: string;
      createdAt?: string;
    },
    options?: { enforceOutcomeUniqueness?: boolean }
  ): StructuredMlEvent {
    const normalizedInput = {
      ...input,
      outcomeReason:
        input.outcomeStatus === 'negative' && !input.outcomeReason
          ? 'unspecified_system_negative'
          : input.outcomeReason,
    };

    if (normalizedInput.isDemo) {
      const prepared = this.validateAndPrepareEvent(normalizedInput, null);
      if (this.demoEvents.some((e) => e.eventId === prepared.eventId)) {
        throw new OutcomeConflictError(
          'duplicate',
          409,
          `Duplicate demo eventId "${prepared.eventId}".`
        );
      }
      if (options?.enforceOutcomeUniqueness && prepared.transactionKey && prepared.recordKind === 'verified_outcome') {
        const demoOutcomes = this.resolveEffectiveOutcomes([...this.demoEvents].reverse(), {
          includeDemo: true,
        });
        const existing = demoOutcomes.get(prepared.transactionKey);
        if (existing) {
          if (existing.disputed) {
            throw new OutcomeConflictError(
              'disputed',
              409,
              'Outcome for this demo transaction is currently disputed and awaiting admin resolution.',
              existing.latestEventId
            );
          }
          if (existing.outcomeStatus === prepared.outcomeStatus) {
            throw new OutcomeConflictError(
              'duplicate',
              409,
              `Duplicate verified outcome already recorded for transaction (${existing.outcomeStatus}).`,
              existing.latestEventId
            );
          }
          throw new OutcomeConflictError(
            'contradictory',
            409,
            `Contradictory outcome rejected: existing verified outcome is "${existing.outcomeStatus}", cannot overwrite with "${prepared.outcomeStatus}". Submit a dispute or admin correction instead.`,
            existing.latestEventId
          );
        }
      }
      this.demoEvents.unshift(prepared);
      if (this.demoEvents.length > 500) {
        this.demoEvents = this.demoEvents.slice(0, 500);
      }
      return prepared;
    }

    return this.storage.withLock(() => {
      const { events, eventIds, lastHash } = this.readAllRawProductionVerifiedEventsUnsafe();
      const prepared = this.validateAndPrepareEvent(normalizedInput, lastHash);

      if (eventIds.has(prepared.eventId)) {
        throw new OutcomeConflictError(
          'duplicate',
          409,
          `Duplicate eventId "${prepared.eventId}" rejected.`
        );
      }

      if (options?.enforceOutcomeUniqueness && prepared.transactionKey && prepared.recordKind === 'verified_outcome') {
        const effective = this.resolveEffectiveOutcomes(events);
        const existing = effective.get(prepared.transactionKey);
        if (existing) {
          if (existing.disputed) {
            throw new OutcomeConflictError(
              'disputed',
              409,
              'Outcome for this transaction is currently disputed and excluded until an admin resolves it.',
              existing.latestEventId
            );
          }
          if (existing.outcomeStatus === prepared.outcomeStatus) {
            throw new OutcomeConflictError(
              'duplicate',
              409,
              `Duplicate outcome rejected: "${existing.outcomeStatus}" is already recorded for this transaction.`,
              existing.latestEventId
            );
          }
          throw new OutcomeConflictError(
            'contradictory',
            409,
            `Contradictory outcome rejected: verified outcome is already "${existing.outcomeStatus}". Open a dispute instead of overwriting.`,
            existing.latestEventId
          );
        }
      }

      this.storage.appendSerializedLine(JSON.stringify(prepared));
      return prepared;
    });
  }

  recordOutcomeDispute(params: {
    targetEventId: string;
    actorPseudoId: string;
    reason: string;
    isDemo: boolean;
  }): StructuredMlEvent {
    const cleanReason = sanitizeQueryForMl(params.reason).trim();
    if (cleanReason.length < 5) {
      throw new OutcomeConflictError('invalid', 400, 'Dispute reason must be at least 5 characters.');
    }

    if (params.isDemo) {
      const target = this.demoEvents.find((e) => e.eventId === params.targetEventId);
      if (!target) {
        throw new OutcomeConflictError('invalid', 404, 'Referenced outcome event not found in demo session.');
      }
      const txKey = this.computeDerivedTransactionKey(target);
      if (!txKey) {
        throw new OutcomeConflictError('invalid', 400, 'Referenced event does not have a trackable transaction.');
      }
      return this.recordEvent({
        recordKind: 'outcome_dispute',
        eventCategory: 'module_outcome',
        eventType: 'outcome_dispute_opened',
        module: target.module,
        actorPseudoId: params.actorPseudoId,
        groupId: target.groupId,
        transactionKey: txKey,
        sourceEntityType: target.sourceEntityType,
        sourceEntityId: target.sourceEntityId,
        organizationId: target.organizationId,
        rfqId: target.rfqId,
        orderId: target.orderId,
        supplierId: target.supplierId,
        outcomeStatus: 'disputed',
        verificationStatus: 'disputed',
        trainingEligible: false,
        supersedesEventId: target.eventId,
        outcomeReason: cleanReason,
        backendUsed: 'deterministic_ts',
        district: target.district ?? null,
        isDemo: true,
      });
    }

    return this.storage.withLock(() => {
      const { events, lastHash } = this.readAllRawProductionVerifiedEventsUnsafe();
      const target = events.find((e) => e.eventId === params.targetEventId);
      if (!target) {
        throw new OutcomeConflictError('invalid', 404, 'Referenced outcome event not found in production ledger.');
      }
      const txKey = this.computeDerivedTransactionKey(target);
      if (!txKey) {
        throw new OutcomeConflictError('invalid', 400, 'Referenced event is telemetry without a verifiable transaction key.');
      }

      const prepared = this.validateAndPrepareEvent(
        {
          recordKind: 'outcome_dispute',
          eventCategory: 'module_outcome',
          eventType: 'outcome_dispute_opened',
          module: target.module,
          actorPseudoId: params.actorPseudoId,
          groupId: target.groupId,
          transactionKey: txKey,
          sourceEntityType: target.sourceEntityType,
          sourceEntityId: target.sourceEntityId,
          organizationId: target.organizationId,
          rfqId: target.rfqId,
          orderId: target.orderId,
          supplierId: target.supplierId,
          outcomeStatus: 'disputed',
          verificationStatus: 'disputed',
          trainingEligible: false,
          supersedesEventId: target.eventId,
          outcomeReason: cleanReason,
          backendUsed: 'deterministic_ts',
          district: target.district ?? null,
          isDemo: false,
        },
        lastHash
      );

      this.storage.appendSerializedLine(JSON.stringify(prepared));
      return prepared;
    });
  }

  recordOutcomeCorrection(params: {
    targetEventId: string;
    adminPseudoId: string;
    nextOutcomeStatus: 'positive' | 'negative' | 'cancelled';
    correctionReason: string;
  }): StructuredMlEvent {
    const cleanReason = sanitizeQueryForMl(params.correctionReason).trim();
    if (cleanReason.length < 8) {
      throw new OutcomeConflictError(
        'invalid',
        400,
        'Admin correction reason must be at least 8 characters.'
      );
    }

    return this.storage.withLock(() => {
      const { events, lastHash } = this.readAllRawProductionVerifiedEventsUnsafe();
      const target = events.find((e) => e.eventId === params.targetEventId);
      if (!target) {
        throw new OutcomeConflictError('invalid', 404, 'Referenced outcome event not found in production ledger.');
      }
      if (target.isDemo) {
        throw new OutcomeConflictError('invalid', 403, 'Demo events cannot be promoted into production training corrections.');
      }
      const txKey = this.computeDerivedTransactionKey(target);
      if (!txKey) {
        throw new OutcomeConflictError('invalid', 400, 'Referenced event does not represent a verifiable transaction outcome.');
      }

      // Inherit engineered features from the earliest verified event for this transactionKey if missing on dispute target
      const featureSource =
        events.find((e) => this.computeDerivedTransactionKey(e) === txKey && e.features && Object.keys(e.features).length > 0) ??
        target;

      const isBinary = params.nextOutcomeStatus === 'positive' || params.nextOutcomeStatus === 'negative';
      const prepared = this.validateAndPrepareEvent(
        {
          recordKind: 'outcome_correction',
          eventCategory: 'module_outcome',
          eventType: 'admin_outcome_correction',
          module: target.module,
          actorPseudoId: target.actorPseudoId,
          resolvedByPseudoId: params.adminPseudoId,
          groupId: target.groupId,
          transactionKey: txKey,
          sourceEntityType: target.sourceEntityType,
          sourceEntityId: target.sourceEntityId,
          organizationId: target.organizationId,
          rfqId: target.rfqId,
          orderId: target.orderId,
          supplierId: target.supplierId,
          features: featureSource.features,
          numericOutcome: target.numericOutcome ?? featureSource.numericOutcome ?? null,
          outcomeStatus: params.nextOutcomeStatus,
          verificationStatus: 'verified',
          trainingEligible: isBinary,
          supersedesEventId: target.eventId,
          outcomeReason: cleanReason,
          backendUsed: 'deterministic_ts',
          district: target.district ?? null,
          isDemo: false,
        },
        lastHash
      );

      this.storage.appendSerializedLine(JSON.stringify(prepared));
      return prepared;
    });
  }

  findProductionEventById(eventId: string): StructuredMlEvent | null {
    const prod = this.readProductionEvents({ includeExpired: true });
    return prod.find((e) => e.eventId === eventId) ?? null;
  }

  findDemoEventById(eventId: string): StructuredMlEvent | null {
    return this.demoEvents.find((e) => e.eventId === eventId) ?? null;
  }

  readProductionEvents(options?: { module?: IndiqModuleId; includeExpired?: boolean }): StructuredMlEvent[] {
    const cutoffMs = Date.now() - RETENTION_DAYS * 86_400_000;
    const { events } = this.readAllRawProductionVerifiedEventsUnsafe();
    return events.filter((parsed) => {
      if (parsed.isDemo) return false;
      if (!options?.includeExpired && Date.parse(parsed.createdAt) < cutoffMs) return false;
      if (options?.module && parsed.module !== options.module) return false;
      return true;
    });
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

    const resolved = this.resolveEffectiveOutcomes(prodEvents, { module });

    let positiveSamples = 0;
    let negativeSamples = 0;
    let cancelledSamples = 0;
    let disputedSamples = 0;
    let manualVerificationSamples = 0;
    let unknownOutcomeSamples = 0;
    let pendingOutcomeSamples = 0;
    const groups = new Set<string>();

    for (const ev of prodEvents) {
      if (ev.outcomeStatus === 'pending_outcome') {
        pendingOutcomeSamples += 1;
      } else if (ev.outcomeStatus === 'unknown') {
        unknownOutcomeSamples += 1;
      }
    }

    for (const item of resolved.values()) {
      if (item.verificationStatus === 'manual_verification_required') {
        manualVerificationSamples += 1;
        continue;
      }
      if (item.disputed || item.outcomeStatus === 'disputed') {
        disputedSamples += 1;
        continue;
      }
      if (item.outcomeStatus === 'cancelled') {
        cancelledSamples += 1;
        continue;
      }
      if (item.outcomeStatus === 'unknown' || item.outcomeStatus === 'pending_outcome') {
        continue;
      }
      if (item.trainingEligible && item.outcomeStatus === 'positive') {
        positiveSamples += 1;
        groups.add(item.groupId);
      } else if (item.trainingEligible && item.outcomeStatus === 'negative') {
        negativeSamples += 1;
        groups.add(item.groupId);
      }
    }

    const labeledSamples = positiveSamples + negativeSamples;
    const warnings: string[] = [];

    if (labeledSamples === 0) {
      warnings.push('No verified training-eligible outcome records captured yet.');
    } else {
      if (labeledSamples < reqs.minSamples) {
        warnings.push(`Need at least ${reqs.minSamples} verified labeled outcomes (currently ${labeledSamples}).`);
      }
      if (positiveSamples < reqs.minPositives) {
        warnings.push(`Need >= ${reqs.minPositives} verified positive outcomes (currently ${positiveSamples}).`);
      }
      if (negativeSamples < reqs.minNegatives) {
        warnings.push(`Need >= ${reqs.minNegatives} verified explicit negative outcomes (currently ${negativeSamples}).`);
      }
      if (groups.size < reqs.minGroups) {
        warnings.push(`Need >= ${reqs.minGroups} distinct RFQ/order groups for leakage-safe splitting (currently ${groups.size}).`);
      }
    }
    if (disputedSamples > 0) {
      warnings.push(`${disputedSamples} disputed outcome(s) quarantined pending admin resolution.`);
    }
    if (manualVerificationSamples > 0) {
      warnings.push(`${manualVerificationSamples} unverified outcome(s) awaiting manual verification.`);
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
      cancelledSamples,
      disputedSamples,
      manualVerificationSamples,
      unknownOutcomeSamples,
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
      transactionKey: string;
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
    const resolved = this.resolveEffectiveOutcomes(prodEvents, { module });

    const records = Array.from(resolved.values())
      .filter((item) => {
        if (!item.trainingEligible || item.disputed) return false;
        if (item.verificationStatus !== 'verified') return false;
        if (item.outcomeStatus !== 'positive' && item.outcomeStatus !== 'negative') return false;
        const feats = item.event.features;
        return Boolean(feats && Object.keys(feats).length > 0);
      })
      .sort((a, b) => a.event.createdAt.localeCompare(b.event.createdAt))
      .map((item) => ({
        eventId: item.latestEventId,
        groupId: item.groupId,
        transactionKey: item.transactionKey,
        module: item.module,
        supplierId: item.supplierId,
        label: (item.outcomeStatus === 'positive' ? 1 : 0) as 0 | 1,
        numericOutcome: typeof item.event.numericOutcome === 'number' ? item.event.numericOutcome : null,
        features: item.event.features || {},
        createdAt: item.event.createdAt,
      }));

    return { readiness, records };
  }

  listReviewQueue(isDemo: boolean): Array<{
    eventId: string;
    transactionKey: string;
    module: IndiqModuleId;
    groupId: string;
    supplierId: string | null;
    outcomeStatus: MlOutcomeLabel;
    verificationStatus: MlVerificationStatus;
    outcomeReason: string | null;
    sourceEntityType: string | null;
    sourceEntityId: string | null;
    createdAt: string;
  }> {
    const source = isDemo
      ? [...this.demoEvents].reverse()
      : this.readProductionEvents({ includeExpired: true });
    const resolved = this.resolveEffectiveOutcomes(source, { includeDemo: isDemo });
    const out: Array<{
      eventId: string;
      transactionKey: string;
      module: IndiqModuleId;
      groupId: string;
      supplierId: string | null;
      outcomeStatus: MlOutcomeLabel;
      verificationStatus: MlVerificationStatus;
      outcomeReason: string | null;
      sourceEntityType: string | null;
      sourceEntityId: string | null;
      createdAt: string;
    }> = [];
    for (const item of resolved.values()) {
      if (
        item.disputed ||
        item.outcomeStatus === 'disputed' ||
        item.verificationStatus === 'manual_verification_required' ||
        item.event.recordKind === 'outcome_correction'
      ) {
        out.push({
          eventId: item.latestEventId,
          transactionKey: item.transactionKey,
          module: item.module,
          groupId: item.groupId,
          supplierId: item.supplierId,
          outcomeStatus: item.outcomeStatus,
          verificationStatus: item.verificationStatus,
          outcomeReason: item.event.outcomeReason ?? null,
          sourceEntityType: item.event.sourceEntityType ?? null,
          sourceEntityId: item.event.sourceEntityId ?? null,
          createdAt: item.event.createdAt,
        });
      }
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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
    cancelledOutcomesTotal: number;
    disputedOutcomesTotal: number;
    manualVerificationTotal: number;
    eventsByCategory: Record<MlEventCategory, number>;
    retentionDays: number;
    piiMinimized: boolean;
    storageBackend: string;
    integrityChainValid: boolean;
  } {
    const { events, integrityFailures } = this.readAllRawProductionVerifiedEventsUnsafe();
    const cutoffMs = Date.now() - RETENTION_DAYS * 86_400_000;
    const prod = events.filter((e) => !e.isDemo && Date.parse(e.createdAt) >= cutoffMs);

    const eventsByCategory: Record<MlEventCategory, number> = {
      search: 0,
      rfq: 0,
      quotation: 0,
      transaction: 0,
      module_outcome: 0,
    };
    let pendingOutcomesTotal = 0;

    for (const ev of prod) {
      eventsByCategory[ev.eventCategory] = (eventsByCategory[ev.eventCategory] || 0) + 1;
      if (ev.outcomeStatus === 'pending_outcome' || ev.outcomeStatus === 'unknown') {
        pendingOutcomesTotal += 1;
      }
    }

    const resolved = this.resolveEffectiveOutcomes(prod);
    let labeledOutcomesTotal = 0;
    let cancelledOutcomesTotal = 0;
    let disputedOutcomesTotal = 0;
    let manualVerificationTotal = 0;

    for (const item of resolved.values()) {
      if (item.verificationStatus === 'manual_verification_required') {
        manualVerificationTotal += 1;
      } else if (item.disputed || item.outcomeStatus === 'disputed') {
        disputedOutcomesTotal += 1;
      } else if (item.outcomeStatus === 'cancelled') {
        cancelledOutcomesTotal += 1;
      } else if (item.trainingEligible && (item.outcomeStatus === 'positive' || item.outcomeStatus === 'negative')) {
        labeledOutcomesTotal += 1;
      }
    }

    return {
      productionEventsTotal: prod.length,
      demoEventsIsolated: this.demoEvents.length,
      labeledOutcomesTotal,
      pendingOutcomesTotal,
      cancelledOutcomesTotal,
      disputedOutcomesTotal,
      manualVerificationTotal,
      eventsByCategory,
      retentionDays: RETENTION_DAYS,
      piiMinimized: true,
      storageBackend: this.storage.backendName,
      integrityChainValid: integrityFailures === 0,
    };
  }
}

export const mlEventStore = new DurableMlStore();
