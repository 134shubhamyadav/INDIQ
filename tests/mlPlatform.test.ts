import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  extractModuleCandidateFeatures,
  INDIQ_FEATURE_SCHEMA_VERSION,
  MODULE_FEATURE_KEYS,
} from '../src/lib/mlFeatures';
import { DurableMlStore, pseudonymizeActorId, sanitizeQueryForMl } from '../server/mlEventStore';
import { rankWithOptionalMlGateway } from '../server/mlGateway';
import type { IndiqModuleId } from '../src/types/network';

const ALL_MODULES: IndiqModuleId[] = [
  'partdna',
  'capacityx',
  'surplusx',
  'jobbridge',
  'servicegraph',
  'loadmesh',
  'trustmesh',
];

const tempDirs: string[] = [];
function makeTempDataDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'indiq-ml-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.ML_SERVICE_URL;
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d && fs.existsSync(d)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  }
});

describe('INDIQ Complete ML Platform — Feature Engineering, Store & Gateway Safety', () => {
  it('produces complete schema-aligned features across all 7 modules with neutral cold-start priors', () => {
    expect(INDIQ_FEATURE_SCHEMA_VERSION).toBe('indiq-features-v1');

    for (const mod of ALL_MODULES) {
      const vec = extractModuleCandidateFeatures(mod, {
        candidateId: `cand-${mod}-new`,
        eligible: true,
        deterministicScore: 76,
        isNewSupplier: true,
      });
      for (const key of MODULE_FEATURE_KEYS[mod]) {
        expect(typeof vec[key]).toBe('number');
        expect(Number.isFinite(vec[key])).toBe(true);
      }
      expect(vec.has_history_flag).toBe(0);
      expect(vec.historical_response_rate).toBe(0.5);
      expect(vec.historical_on_time_rate).toBe(0.5);
      expect(vec.historical_dispute_rate).toBe(0);
    }
  });

  it('sanitizes PII from search text and pseudonymizes actor identifiers irreversibly', () => {
    const rawQuery = 'Need 6205 bearing call +91 9876543210 email buyer@plant.in GSTIN 27AAACT1234F1Z5';
    const clean = sanitizeQueryForMl(rawQuery);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('buyer@plant.in');
    expect(clean).not.toContain('27AAACT1234F1Z5');
    expect(clean).toContain('[phone]');
    expect(clean).toContain('[email]');
    expect(clean).toContain('[gstin]');

    const p1 = pseudonymizeActorId('uid-123');
    const p2 = pseudonymizeActorId('uid-123');
    expect(p1).toBe(p2);
    expect(p1.startsWith('actor_')).toBe(true);
    expect(p1).not.toContain('uid-123');
  });

  it('isolates demo events strictly, ignores pending search impressions, and enforces real readiness thresholds', () => {
    const dir = makeTempDataDir();
    const store = new DurableMlStore(dir);

    // 1) Initial state must honestly await real training data
    const initial = store.computeDatasetReadiness('partdna');
    expect(initial.status).toBe('awaiting_real_training_data');
    expect(initial.readyForTraining).toBe(false);
    expect(initial.labeledSamples).toBe(0);

    // 2) Record 40 demo events — must NEVER leak into production dataset readiness
    for (let i = 0; i < 40; i++) {
      store.recordEvent({
        eventCategory: 'transaction',
        eventType: 'demo_quote_outcome',
        module: 'partdna',
        actorPseudoId: 'actor_demo',
        groupId: `demo-rfq-${i}`,
        supplierId: `sup-${i}`,
        outcomeStatus: i % 2 === 0 ? 'positive' : 'negative',
        backendUsed: 'deterministic_ts',
        isDemo: true,
      });
    }
    const afterDemo = store.computeDatasetReadiness('partdna');
    expect(afterDemo.totalProductionEvents).toBe(0);
    expect(afterDemo.totalDemoEventsExcluded).toBe(40);
    expect(afterDemo.status).toBe('awaiting_real_training_data');

    // 3) Unclicked production search impressions (pending_outcome) must NOT become negative labels
    for (let i = 0; i < 35; i++) {
      store.recordEvent({
        eventCategory: 'search',
        eventType: 'parts_match_search',
        module: 'partdna',
        actorPseudoId: `actor_${i}`,
        groupId: `srch-${i}`,
        outcomeStatus: 'pending_outcome',
        backendUsed: 'deterministic_ts',
        isDemo: false,
      });
    }
    const afterSearches = store.computeDatasetReadiness('partdna');
    expect(afterSearches.totalProductionEvents).toBe(35);
    expect(afterSearches.pendingOutcomeSamples).toBe(35);
    expect(afterSearches.labeledSamples).toBe(0);
    expect(afterSearches.negativeSamples).toBe(0);
    expect(afterSearches.status).toBe('awaiting_real_training_data');

    // 4) Add insufficient labeled production records (<30 for partdna)
    for (let i = 0; i < 6; i++) {
      store.recordEvent({
        eventCategory: 'transaction',
        eventType: 'partdna_quote_outcome',
        module: 'partdna',
        actorPseudoId: `actor_prod_${i}`,
        groupId: `rfq-prod-${i}`,
        supplierId: `sup-prod-${i}`,
        outcomeStatus: i % 2 === 0 ? 'positive' : 'negative',
        backendUsed: 'deterministic_ts',
        isDemo: false,
      });
    }
    const insufficient = store.computeDatasetReadiness('partdna');
    expect(insufficient.labeledSamples).toBe(6);
    expect(insufficient.readyForTraining).toBe(false);
    expect(insufficient.status).toBe('insufficient_training_data');

    // 5) Add remaining real labeled outcomes across >=10 distinct groups to reach dataset_ready
    for (let i = 6; i < 32; i++) {
      store.recordEvent({
        eventCategory: 'transaction',
        eventType: 'partdna_quote_outcome',
        module: 'partdna',
        actorPseudoId: `actor_prod_${i}`,
        groupId: `rfq-prod-${i}`,
        supplierId: `sup-prod-${i}`,
        outcomeStatus: i % 2 === 0 ? 'positive' : 'negative',
        backendUsed: 'deterministic_ts',
        isDemo: false,
      });
    }
    const ready = store.computeDatasetReadiness('partdna');
    expect(ready.labeledSamples).toBe(32);
    expect(ready.readyForTraining).toBe(true);
    expect(ready.status).toBe('dataset_ready');

    store.clearDemoEvents();
    expect(store.readDemoEvents().length).toBe(0);
  });

  it('never reports fastapi_ml when FastAPI returns untrained baseline and always enforces hard eligibility constraints', async () => {
    const candidates = [
      {
        candidateId: 'cand-ineligible',
        eligible: false,
        deterministicScore: 25,
        features: extractModuleCandidateFeatures('capacityx', {
          candidateId: 'cand-ineligible',
          eligible: false,
          deterministicScore: 25,
        }),
      },
      {
        candidateId: 'cand-eligible-a',
        eligible: true,
        deterministicScore: 80,
        features: extractModuleCandidateFeatures('capacityx', {
          candidateId: 'cand-eligible-a',
          eligible: true,
          deterministicScore: 80,
        }),
      },
      {
        candidateId: 'cand-eligible-b',
        eligible: true,
        deterministicScore: 90,
        features: extractModuleCandidateFeatures('capacityx', {
          candidateId: 'cand-eligible-b',
          eligible: true,
          deterministicScore: 90,
        }),
      },
    ];

    // Case A: ML_SERVICE_URL unset -> deterministic_ts fallback
    const noUrlRes = await rankWithOptionalMlGateway({
      module: 'capacityx',
      query: 'CNC turning SS316',
      candidates,
    });
    expect(noUrlRes.backendUsed).toBe('deterministic_ts');
    expect(noUrlRes.orderedCandidateIds).toEqual(['cand-eligible-b', 'cand-eligible-a', 'cand-ineligible']);

    // Case B: FastAPI responds with fastapi_baseline_untrained -> must reject fastapi_ml
    process.env.ML_SERVICE_URL = 'http://127.0.0.1:8009';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          backend: 'fastapi_baseline_untrained',
          module: 'capacityx',
          weights_loaded: false,
          model_loaded: false,
          status: 'awaiting_real_training_data',
          ranked_candidates: [],
        }),
      })
    );
    const untrainedRes = await rankWithOptionalMlGateway({
      module: 'capacityx',
      query: 'CNC turning SS316',
      candidates,
    });
    expect(untrainedRes.backendUsed).toBe('deterministic_ts');
    expect(untrainedRes.fallbackReason).toBe('awaiting_real_training_data');

    // Case C: FastAPI responds with real loaded weights BUT tries to place ineligible candidate first -> gateway enforces hard eligibility boundary
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          backend: 'fastapi_ml',
          module: 'capacityx',
          model_version: 'v1.0.0-real',
          weights_loaded: true,
          model_loaded: true,
          status: 'ready',
          ranked_candidates: [
            { candidate_id: 'cand-ineligible', eligible: false, ml_score: 0.99 },
            { candidate_id: 'cand-eligible-a', eligible: true, ml_score: 0.91, explanation: 'High verified track record' },
            { candidate_id: 'cand-eligible-b', eligible: true, ml_score: 0.72 },
          ],
        }),
      })
    );
    const trainedRes = await rankWithOptionalMlGateway({
      module: 'capacityx',
      query: 'CNC turning SS316',
      candidates,
    });
    expect(trainedRes.backendUsed).toBe('fastapi_ml');
    expect(trainedRes.modelVersion).toBe('v1.0.0-real');
    // Eligible candidates reordered by ML, ineligible strictly forced to the end
    expect(trainedRes.orderedCandidateIds).toEqual([
      'cand-eligible-a',
      'cand-eligible-b',
      'cand-ineligible',
    ]);
  });
});
