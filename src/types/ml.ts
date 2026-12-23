import type { IndiqModuleId } from './network';

export type MlLifecycleState =
  | 'awaiting_real_training_data'
  | 'insufficient_training_data'
  | 'dataset_ready'
  | 'training'
  | 'training_failed'
  | 'trained'
  | 'model_loading'
  | 'model_load_failed'
  | 'ready'
  | 'degraded'
  | 'disabled';

export type MlBackendType = 'deterministic_ts' | 'fastapi_ml';

export type MlEventCategory =
  | 'search'
  | 'rfq'
  | 'quotation'
  | 'transaction'
  | 'module_outcome';

export type MlOutcomeLabel =
  | 'pending_outcome'
  | 'positive'
  | 'negative'
  | 'cancelled'
  | 'disputed'
  | 'unknown';

export type MlVerificationStatus =
  | 'verified'
  | 'manual_verification_required'
  | 'disputed'
  | 'rejected'
  | 'not_applicable';

export type MlRecordKind =
  | 'telemetry'
  | 'verified_outcome'
  | 'outcome_dispute'
  | 'outcome_correction';

export type MlTransactionEntityType =
  | 'order'
  | 'quotation'
  | 'rfq'
  | 'service_rfq'
  | 'service_quote'
  | 'repair_request'
  | 'express_hold'
  | 'surplus_request';

export interface StructuredMlEvent {
  eventId: string;
  schemaVersion: string;
  recordKind?: MlRecordKind;
  eventCategory: MlEventCategory;
  eventType: string;
  module: IndiqModuleId;
  /** Privacy-safe HMAC-SHA256 pseudonymous identifier (never raw email/phone) */
  actorPseudoId: string;
  /** Group identifier used for leakage-free group splitting (rfqId / searchId / orderId) */
  groupId: string;
  /** Canonical deduplication key: module:entityType:entityId:supplierId */
  transactionKey?: string;
  sourceEntityType?: MlTransactionEntityType;
  sourceEntityId?: string;
  organizationId?: string;
  searchId?: string;
  rfqId?: string;
  orderId?: string;
  supplierId?: string;
  querySanitized?: string;
  filters?: Record<string, string | number | boolean | null>;
  candidateIds?: string[];
  candidateRankings?: Array<{
    candidateId: string;
    rank: number;
    eligible: boolean;
    deterministicScore: number;
    mlScore?: number | null;
  }>;
  /** Engineered deterministic numeric features attached for supervised training */
  features?: Record<string, number>;
  /** Explicit outcome label — never infer negative label from an unclicked search impression or unanswered RFQ */
  outcomeStatus: MlOutcomeLabel;
  verificationStatus?: MlVerificationStatus;
  businessStatus?: string | null;
  trainingEligible?: boolean;
  supersedesEventId?: string | null;
  resolvedByPseudoId?: string | null;
  /** Optional continuous target (e.g., actual lead time hours, delivery delay hours, quoted INR) */
  numericOutcome?: number | null;
  outcomeReason?: string | null;
  backendUsed: MlBackendType;
  fallbackReason?: string | null;
  latencyMs?: number | null;
  district?: string | null;
  isDemo: boolean;
  prevEventHash?: string | null;
  integrityHash?: string | null;
  createdAt: string;
}

export interface MlEvaluationMetrics {
  sampleCount: number;
  positiveCount: number;
  negativeCount: number;
  rocAuc?: number | null;
  f1Score?: number | null;
  precision?: number | null;
  recall?: number | null;
  precisionAt3?: number | null;
  recallAt3?: number | null;
  ndcgAt5?: number | null;
  brierScore?: number | null;
  calibrationError?: number | null;
  mae?: number | null;
  rmse?: number | null;
  baselineComparison?: {
    baselineMetricName: string;
    baselineScore: number | null;
    modelScore: number | null;
    delta: number | null;
    promotionThreshold: number;
    meetsPromotionThreshold: boolean;
  } | null;
}

export interface ModuleMlModelMetadata {
  module: IndiqModuleId;
  modelName: string;
  taskType: 'ranking_binary' | 'regression_plus_ranking';
  modelVersion: string | null;
  previousVersion: string | null;
  status: MlLifecycleState;
  modelWeightsLoaded: boolean;
  datasetVersion: string | null;
  featureSchemaVersion: string;
  trainingSampleCount: number;
  evalSampleCount: number;
  artifactChecksum: string | null;
  trainedAt: string | null;
  lastInferenceAt: string | null;
  lastError: string | null;
  metrics: MlEvaluationMetrics | null;
  promotionEligible: boolean;
  notes: string;
}

export interface MlDatasetReadinessReport {
  module: IndiqModuleId;
  totalProductionEvents: number;
  totalDemoEventsExcluded: number;
  labeledSamples: number;
  positiveSamples: number;
  negativeSamples: number;
  cancelledSamples?: number;
  disputedSamples?: number;
  manualVerificationSamples?: number;
  unknownOutcomeSamples?: number;
  pendingOutcomeSamples: number;
  uniqueGroups: number;
  minRequiredSamples: number;
  minRequiredPositives: number;
  minRequiredNegatives: number;
  readyForTraining: boolean;
  status: MlLifecycleState;
  warnings: string[];
  checkedAt: string;
}

export interface MlMonitoringSnapshot {
  totalInferences: number;
  fastapiMlInferences: number;
  deterministicFallbackInferences: number;
  serviceFailures: number;
  schemaValidationFailures: number;
  meanLatencyMs: number | null;
  p95LatencyMs: number | null;
  lastInferenceAt: string | null;
  lastFallbackReason: string | null;
  driftIndicators: Array<{
    module: IndiqModuleId;
    featureName: string;
    baselineMean: number | null;
    recentMean: number | null;
    driftRatio: number | null;
    status: 'insufficient_baseline' | 'stable' | 'watch' | 'drift_detected';
  }>;
}

export interface MlPlatformOverviewResponse {
  serviceConfigured: boolean;
  serviceReachable: boolean;
  overallStatus: MlLifecycleState;
  featureSchemaVersion: string;
  trainedModulesCount: number;
  readyModulesCount: number;
  awaitingDataModulesCount: number;
  lastTrainingAt: string | null;
  lastInferenceAt: string | null;
  modules: ModuleMlModelMetadata[];
  datasetReadiness: MlDatasetReadinessReport[];
  dataSummary: {
    productionEventsTotal: number;
    demoEventsIsolated: number;
    labeledOutcomesTotal: number;
    pendingOutcomesTotal: number;
    cancelledOutcomesTotal?: number;
    disputedOutcomesTotal?: number;
    manualVerificationTotal?: number;
    eventsByCategory: Record<MlEventCategory, number>;
    retentionDays: number;
    piiMinimized: boolean;
    storageBackend?: string;
    integrityChainValid?: boolean;
  };
  monitoring: MlMonitoringSnapshot;
  recentEvents: StructuredMlEvent[];
}
