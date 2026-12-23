import { z } from 'zod';
import { INDIQ_FEATURE_SCHEMA_VERSION } from '../src/lib/mlFeatures';
import type { MlBackendType } from '../src/types/ml';
import type { IndiqModuleId } from '../src/types/network';
import { mlEventStore } from './mlEventStore';

const RankedCandidateResponseSchema = z.object({
  candidate_id: z.string().min(1).max(160),
  eligible: z.boolean(),
  ml_score: z.number().min(0).max(1).nullable().optional(),
  deterministic_score: z.number().optional(),
  explanation: z.string().max(400).optional(),
});

const FastApiRankResponseSchema = z.object({
  backend: z.enum(['fastapi_ml', 'fastapi_baseline_untrained']),
  module: z.string(),
  model_name: z.string().optional(),
  model_version: z.string().nullable().optional(),
  weights_loaded: z.boolean(),
  model_loaded: z.boolean(),
  status: z.string().optional(),
  inference_ms: z.number().optional(),
  ranked_candidates: z.array(RankedCandidateResponseSchema),
});

export interface MlGatewayCandidateInput {
  candidateId: string;
  eligible: boolean;
  deterministicScore: number;
  features: Record<string, number>;
  textSummary?: string;
}

export interface MlGatewayRankResult {
  backendUsed: MlBackendType;
  orderedCandidateIds: string[];
  mlScoresByCandidate: Record<string, number>;
  explanationsByCandidate: Record<string, string>;
  modelVersion: string | null;
  fallbackReason: string | null;
  latencyMs: number;
}

export async function probeFastApiMlHealth(): Promise<{
  configured: boolean;
  reachable: boolean;
  weightsLoaded: boolean;
  honestStatus: string;
  loadedModels: string[];
}> {
  const mlUrl = (process.env.ML_SERVICE_URL || '').trim().replace(/\/+$/, '');
  if (!mlUrl) {
    return {
      configured: false,
      reachable: false,
      weightsLoaded: false,
      honestStatus: 'awaiting_real_training_data',
      loadedModels: [],
    };
  }
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1200);
    const res = await fetch(`${mlUrl}/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        configured: true,
        reachable: false,
        weightsLoaded: false,
        honestStatus: 'degraded',
        loadedModels: [],
      };
    }
    const body = (await res.json()) as {
      model_weights_loaded?: boolean;
      honest_status?: string;
      loaded_models?: string[];
    };
    return {
      configured: true,
      reachable: true,
      weightsLoaded: Boolean(body.model_weights_loaded),
      honestStatus: String(body.honest_status || 'awaiting_real_training_data'),
      loadedModels: Array.isArray(body.loaded_models) ? body.loaded_models : [],
    };
  } catch {
    return {
      configured: true,
      reachable: false,
      weightsLoaded: false,
      honestStatus: 'degraded',
      loadedModels: [],
    };
  }
}

/**
 * Queries the optional Python FastAPI ML microservice for candidate reranking.
 * Guarantees:
 * - Never marks `backendUsed = 'fastapi_ml'` unless a trained, checksum-verified model loaded weights.
 * - Never promotes an `eligible === false` candidate above eligible candidates.
 * - Automatically falls back to deterministic TypeScript ordering on timeout, error, or schema mismatch.
 */
export async function rankWithOptionalMlGateway(params: {
  module: IndiqModuleId;
  query: string;
  candidates: MlGatewayCandidateInput[];
}): Promise<MlGatewayRankResult> {
  const started = Date.now();
  const eligibleIds = new Set(params.candidates.filter((c) => c.eligible).map((c) => c.candidateId));
  const deterministicOrder = [...params.candidates]
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.deterministicScore - a.deterministicScore;
    })
    .map((c) => c.candidateId);

  const mlUrl = (process.env.ML_SERVICE_URL || '').trim().replace(/\/+$/, '');
  const finishFallback = (
    reason: string,
    opts?: { serviceFailure?: boolean; schemaError?: boolean }
  ): MlGatewayRankResult => {
    const latencyMs = Math.max(1, Date.now() - started);
    mlEventStore.recordInferenceTelemetry({
      module: params.module,
      backendUsed: 'deterministic_ts',
      latencyMs,
      fallbackReason: reason,
      serviceFailure: opts?.serviceFailure,
      schemaError: opts?.schemaError,
    });
    return {
      backendUsed: 'deterministic_ts',
      orderedCandidateIds: deterministicOrder,
      mlScoresByCandidate: {},
      explanationsByCandidate: {},
      modelVersion: null,
      fallbackReason: reason,
      latencyMs,
    };
  };

  if (!mlUrl) {
    return finishFallback('ml_service_not_configured');
  }
  if (eligibleIds.size === 0) {
    return finishFallback('no_eligible_candidates');
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1600);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const internalSecret = (process.env.INDIQ_ML_INTERNAL_SECRET || '').trim();
    if (internalSecret) headers['X-ML-Secret'] = internalSecret;

    const res = await fetch(`${mlUrl}/rank`, {
      method: 'POST',
      headers,
      signal: ctrl.signal,
      body: JSON.stringify({
        module: params.module,
        query: params.query.slice(0, 240),
        feature_schema_version: INDIQ_FEATURE_SCHEMA_VERSION,
        candidates: params.candidates.slice(0, 60).map((c) => ({
          candidate_id: c.candidateId,
          eligible: c.eligible,
          deterministic_score: c.deterministicScore,
          features: c.features,
          text_summary: c.textSummary?.slice(0, 240),
        })),
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return finishFallback(`ml_http_${res.status}`, { serviceFailure: true });
    }

    const jsonBody = await res.json();
    const parsed = FastApiRankResponseSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return finishFallback('ml_schema_validation_failed', { schemaError: true });
    }

    const data = parsed.data;
    // CRITICAL FIX: Never report fastapi_ml if FastAPI returned an untrained baseline
    if (
      data.backend !== 'fastapi_ml' ||
      !data.weights_loaded ||
      !data.model_loaded
    ) {
      return finishFallback(data.status || 'awaiting_real_training_data');
    }

    // Reconstruct ordered candidate IDs while strictly enforcing hard eligibility gate
    const seen = new Set<string>();
    const eligibleRanked: string[] = [];
    const mlScoresByCandidate: Record<string, number> = {};
    const explanationsByCandidate: Record<string, string> = {};

    for (const row of data.ranked_candidates) {
      if (!eligibleIds.has(row.candidate_id) || seen.has(row.candidate_id)) continue;
      seen.add(row.candidate_id);
      eligibleRanked.push(row.candidate_id);
      if (typeof row.ml_score === 'number') {
        mlScoresByCandidate[row.candidate_id] = row.ml_score;
      }
      if (row.explanation) {
        explanationsByCandidate[row.candidate_id] = row.explanation;
      }
    }

    // Append any eligible candidates omitted by ML, followed strictly by ineligible candidates
    const remainingEligible = deterministicOrder.filter((id) => eligibleIds.has(id) && !seen.has(id));
    const ineligibleOrder = deterministicOrder.filter((id) => !eligibleIds.has(id));

    const latencyMs = Math.max(1, Date.now() - started);
    mlEventStore.recordInferenceTelemetry({
      module: params.module,
      backendUsed: 'fastapi_ml',
      latencyMs,
      features: params.candidates[0]?.features,
    });

    return {
      backendUsed: 'fastapi_ml',
      orderedCandidateIds: [...eligibleRanked, ...remainingEligible, ...ineligibleOrder],
      mlScoresByCandidate,
      explanationsByCandidate,
      modelVersion: data.model_version ?? null,
      fallbackReason: null,
      latencyMs,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return finishFallback(isAbort ? 'ml_service_timeout' : 'ml_service_unreachable', {
      serviceFailure: true,
    });
  }
}
