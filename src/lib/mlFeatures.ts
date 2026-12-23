import type { IndiqModuleId } from '../types/network';

export const INDIQ_FEATURE_SCHEMA_VERSION = 'indiq-features-v1';

export const MODULE_MIN_TRAINING_REQUIREMENTS: Record<
  IndiqModuleId,
  { minSamples: number; minPositives: number; minNegatives: number; minGroups: number; taskType: 'ranking_binary' | 'regression_plus_ranking' }
> = {
  partdna: { minSamples: 30, minPositives: 8, minNegatives: 8, minGroups: 10, taskType: 'ranking_binary' },
  capacityx: { minSamples: 25, minPositives: 6, minNegatives: 6, minGroups: 8, taskType: 'ranking_binary' },
  surplusx: { minSamples: 25, minPositives: 6, minNegatives: 6, minGroups: 8, taskType: 'regression_plus_ranking' },
  jobbridge: { minSamples: 25, minPositives: 6, minNegatives: 6, minGroups: 8, taskType: 'ranking_binary' },
  servicegraph: { minSamples: 25, minPositives: 6, minNegatives: 6, minGroups: 8, taskType: 'ranking_binary' },
  loadmesh: { minSamples: 25, minPositives: 6, minNegatives: 6, minGroups: 8, taskType: 'regression_plus_ranking' },
  trustmesh: { minSamples: 30, minPositives: 8, minNegatives: 8, minGroups: 10, taskType: 'ranking_binary' },
};

export interface CandidateFeatureInput {
  candidateId: string;
  eligible: boolean;
  deterministicScore: number;
  distanceKm?: number | null;
  textSimilarity?: number | null;
  exactMatch?: boolean;
  verifiedIdentity?: boolean;
  gstVerified?: boolean;
  certificationsCount?: number;
  weeklyAvailableHours?: number | null;
  toleranceMarginMm?: number | null;
  leadTimeDays?: number | null;
  priceRatio?: number | null;
  stockFreshnessDays?: number | null;
  historicalResponseRate?: number | null;
  historicalOnTimeRate?: number | null;
  historicalDisputeRate?: number | null;
  isNewSupplier?: boolean;
  payloadUtilizationRatio?: number | null;
  isReturnLoad?: boolean;
  surplusAgeDays?: number | null;
}

/**
 * Deterministic shared feature extraction vector (`indiq-features-v1`).
 * Never uses missing transaction history as a negative penalty for new verified suppliers.
 */
export function extractModuleCandidateFeatures(
  module: IndiqModuleId,
  input: CandidateFeatureInput
): Record<string, number> {
  const distanceKm = typeof input.distanceKm === 'number' && Number.isFinite(input.distanceKm)
    ? Math.max(0, Math.min(2000, input.distanceKm))
    : 250;

  const base: Record<string, number> = {
    eligible_flag: input.eligible ? 1 : 0,
    deterministic_score_norm: Math.max(0, Math.min(1, (input.deterministicScore || 0) / 100)),
    distance_proximity_score: Number((1 / (1 + distanceKm / 45)).toFixed(4)),
    text_similarity: Math.max(0, Math.min(1, input.textSimilarity ?? 0)),
    exact_match_flag: input.exactMatch ? 1 : 0,
    verified_identity_flag: input.verifiedIdentity ? 1 : 0,
    gst_verified_flag: input.gstVerified ? 1 : 0,
    certification_count_norm: Math.min(1, (input.certificationsCount ?? 0) / 4),
    has_history_flag: input.isNewSupplier ? 0 : 1,
    historical_response_rate:
      typeof input.historicalResponseRate === 'number' ? Math.max(0, Math.min(1, input.historicalResponseRate)) : 0.5,
    historical_on_time_rate:
      typeof input.historicalOnTimeRate === 'number' ? Math.max(0, Math.min(1, input.historicalOnTimeRate)) : 0.5,
    historical_dispute_rate:
      typeof input.historicalDisputeRate === 'number' ? Math.max(0, Math.min(1, input.historicalDisputeRate)) : 0,
  };

  if (module === 'partdna') {
    base.stock_freshness_score =
      typeof input.stockFreshnessDays === 'number'
        ? Number(Math.max(0, 1 - Math.min(30, input.stockFreshnessDays) / 30).toFixed(4))
        : 0.25;
  } else if (module === 'capacityx' || module === 'jobbridge') {
    base.weekly_hours_norm =
      typeof input.weeklyAvailableHours === 'number' ? Math.min(1, Math.max(0, input.weeklyAvailableHours / 80)) : 0.2;
    base.tolerance_margin_score =
      typeof input.toleranceMarginMm === 'number' ? Math.max(0, Math.min(1, 0.5 + input.toleranceMarginMm * 5)) : 0.5;
    base.lead_time_score =
      typeof input.leadTimeDays === 'number' ? Number((1 / (1 + Math.max(0, input.leadTimeDays) / 7)).toFixed(4)) : 0.4;
  } else if (module === 'surplusx') {
    base.price_competitiveness =
      typeof input.priceRatio === 'number' && input.priceRatio > 0
        ? Number(Math.max(0, Math.min(1, 1.2 - input.priceRatio)).toFixed(4))
        : 0.5;
    base.surplus_freshness =
      typeof input.surplusAgeDays === 'number'
        ? Number(Math.max(0, 1 - Math.min(180, input.surplusAgeDays) / 180).toFixed(4))
        : 0.5;
  } else if (module === 'loadmesh') {
    base.payload_utilization =
      typeof input.payloadUtilizationRatio === 'number'
        ? Math.max(0, Math.min(1, input.payloadUtilizationRatio))
        : 0.5;
    base.return_load_flag = input.isReturnLoad ? 1 : 0;
  } else if (module === 'servicegraph') {
    base.lead_time_score =
      typeof input.leadTimeDays === 'number' ? Number((1 / (1 + Math.max(0, input.leadTimeDays) / 2)).toFixed(4)) : 0.4;
  }

  return base;
}

export const MODULE_FEATURE_KEYS: Record<IndiqModuleId, string[]> = {
  partdna: [
    'deterministic_score_norm',
    'distance_proximity_score',
    'text_similarity',
    'exact_match_flag',
    'verified_identity_flag',
    'gst_verified_flag',
    'certification_count_norm',
    'historical_response_rate',
    'historical_on_time_rate',
    'historical_dispute_rate',
    'stock_freshness_score',
  ],
  capacityx: [
    'deterministic_score_norm',
    'distance_proximity_score',
    'verified_identity_flag',
    'gst_verified_flag',
    'certification_count_norm',
    'historical_response_rate',
    'historical_on_time_rate',
    'weekly_hours_norm',
    'tolerance_margin_score',
    'lead_time_score',
  ],
  surplusx: [
    'deterministic_score_norm',
    'distance_proximity_score',
    'text_similarity',
    'verified_identity_flag',
    'gst_verified_flag',
    'price_competitiveness',
    'surplus_freshness',
  ],
  jobbridge: [
    'deterministic_score_norm',
    'distance_proximity_score',
    'verified_identity_flag',
    'gst_verified_flag',
    'certification_count_norm',
    'historical_response_rate',
    'historical_on_time_rate',
    'weekly_hours_norm',
    'tolerance_margin_score',
    'lead_time_score',
  ],
  servicegraph: [
    'deterministic_score_norm',
    'distance_proximity_score',
    'text_similarity',
    'verified_identity_flag',
    'gst_verified_flag',
    'certification_count_norm',
    'historical_response_rate',
    'lead_time_score',
  ],
  loadmesh: [
    'deterministic_score_norm',
    'distance_proximity_score',
    'verified_identity_flag',
    'gst_verified_flag',
    'historical_on_time_rate',
    'payload_utilization',
    'return_load_flag',
  ],
  trustmesh: [
    'deterministic_score_norm',
    'verified_identity_flag',
    'gst_verified_flag',
    'certification_count_norm',
    'has_history_flag',
    'historical_response_rate',
    'historical_on_time_rate',
    'historical_dispute_rate',
  ],
};
