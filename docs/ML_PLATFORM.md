# INDIQ ML Intelligence Platform Documentation

## 1. Architecture Overview

INDIQ operates a hybrid **Deterministic Engineering + Supervised ML Reranking** architecture across all 7 modules (`PARTDNA`, `CAPACITYX`, `SURPLUSX`, `JOBBRIDGE`, `SERVICEGRAPH`, `LOADMESH`, `TRUSTMESH`).

```
Express API (server.ts / server/networkOpsRoutes.ts)
  │
  ├── Deterministic Constraint Engines (matchingEngine.ts / networkMatchingEngine.ts)
  │     └── Enforces bore/OD/width, seal/shield, tolerance (±mm), envelope, payload, LOTO notices
  │
  ├── Privacy-Minimized Event Store (server/mlEventStore.ts)
  │     ├── data/ml-events.ndjson     (append-only real production telemetry & outcomes)
  │     ├── data/ml-registry.json     (7-module lifecycle state & artifact metadata)
  │     ├── data/ml-monitoring.json   (latency, fallback rate, feature baselines)
  │     └── in-memory demoEvents        (quarantined — never persisted to training sets)
  │
  ├── Verified ML Gateway (server/mlGateway.ts)
  │     ├── Timeout: 1600ms, Zod schema validation
  │     ├── Refuses `fastapi_ml` unless backend === 'fastapi_ml' && weights_loaded && model_loaded
  │     ├── Strictly preserves hard eligibility boundary (`eligible: false` never promoted)
  │     └── Automatic zero-downtime fallback to `deterministic_ts`
  │
  └── Optional Python ML Microservice (ml_service/)
        ├── datasets/pipeline.py      (dedup, demo quarantine, group-split, SHA-256 dataset manifest)
        ├── training/trainer.py       (L2 logistic + Ridge regression, stdlib + scikit-learn support)
        ├── evaluation/evaluator.py   (ROC-AUC, F1, Precision@3, NDCG@5, Brier, ECE calibration)
        ├── model_loader.py           (5-gate SHA-256 checksum & schema loader + rollback)
        ├── monitoring/monitor.py     (runtime counters, latency percentiles, drift audit)
        ├── inference.py              (module reranker + feature attribution explanations)
        └── main.py                   (FastAPI /health, /models, /rank, /predict, /feedback, /metrics, /reload)
```

---

## 2. Lifecycle State Machine (Per Module)

Each of the 7 INDIQ modules independently tracks its ML lifecycle state:

1. `awaiting_real_training_data` — Zero labeled real production outcome events recorded yet.
2. `insufficient_training_data` — Some labeled outcomes exist, but minimum samples, positives, negatives, or unique RFQ/order groups are not yet met.
3. `dataset_ready` — Clean, deduplicated, leakage-safe group-split dataset satisfies thresholds.
4. `training` / `training_failed` — Active training pipeline execution or failed training run.
5. `trained` — Versioned model artifact (`model.json` + `manifest.json` + SHA-256 checksum) created and evaluated, awaiting promotion or manual review.
6. `model_loading` / `model_load_failed` — Artifact verification phase inside FastAPI.
7. `ready` — Checksum-verified weights loaded in FastAPI and serving `/rank` requests (`model_weights_loaded: true`).
8. `degraded` — Trained model exists, but FastAPI is unreachable/timed out; deterministic TypeScript fallback active.
9. `disabled` — Module explicitly reverted to deterministic TypeScript rules.

---

## 3. Data Privacy, Demo Isolation & Integrity Guarantees

- **Strict Demo Isolation**: Demo Sandbox events (`isDemo: true`) are buffered strictly in memory and cleared on `/api/demo/reset`. Both TypeScript and Python pipelines reject `isDemo: true` records.
- **No Fake Negative Labels**: Search impressions without recorded RFQ/order outcomes remain `pending_outcome` and are excluded from supervised binary training targets. Only explicit quote acceptances/rejections, order deliveries/cancellations, or explicit admin/buyer `/api/ml/feedback` outcomes provide labels.
- **PII Redaction & Pseudonymization**: Queries are sanitized via regex (`[email]`, `[phone]`, `[gstin]`), and actor identifiers are hashed with HMAC-SHA256 (`ML_PSEUDONYM_SALT`).
- **Retention Pruning**: Production telemetry older than `ML_RETENTION_DAYS` (default `365`) is pruned on read.
- **New Supplier Fairness**: Missing historical transaction metrics map to neutral priors (`has_history_flag: 0`, `historical_response_rate: 0.5`, `historical_on_time_rate: 0.5`) so new verified Maharashtra suppliers are never suppressed.
- **Hard Constraint Immunity**: ML scores only reorder *eligible* candidates. Incompatible bearings, out-of-tolerance CNC shops, or overloaded logistics vehicles remain strictly below all eligible candidates. `SERVICEGRAPH` always attaches its non-diagnostic LOTO advisory notice.

---

## 4. Seven-Module Specifications & Minimum Training Thresholds

| Module | Task Type | Min Samples | Min Pos / Neg | Min Groups | Primary Ranking Signal |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **PARTDNA** | `ranking_binary` | 30 | 8 / 8 | 10 | Quote acceptance, lead-time reliability, stock freshness |
| **CAPACITYX** | `ranking_binary` | 25 | 6 / 6 | 8 | Tolerance margin, machine hours, on-time execution |
| **SURPLUSX** | `regression_plus_ranking` | 25 | 6 / 6 | 8 | Discount competitiveness, item freshness, conversion |
| **JOBBRIDGE** | `ranking_binary` | 25 | 6 / 6 | 8 | Process capability fit, batch turnaround, verification |
| **SERVICEGRAPH** | `ranking_binary` | 25 | 6 / 6 | 8 | SLA adherence, on-site dispatch completion |
| **LOADMESH** | `regression_plus_ranking` | 25 | 6 / 6 | 8 | Corridor match, payload utilization, return-load rate |
| **TRUSTMESH** | `ranking_binary` | 30 | 8 / 8 | 10 | Delivery completion vs cancellation/dispute ratio |

---

## 5. Operator Commands (Linux / macOS & Windows PowerShell)

### Run Python ML Unit Tests (No External ML Deps Required)
```bash
# Linux / macOS
python3 -m unittest discover -s ml_service/tests -v

# Windows PowerShell
py -3 -m unittest discover -s ml_service/tests -v
```

### Validate Dataset Readiness
```bash
# Linux / macOS
python3 ml_service/scripts/run_pipeline.py validate --module all

# Windows PowerShell
py -3 ml_service/scripts/run_pipeline.py validate --module all
```

### Train, Evaluate & Promote a Module Model (Once Real Production Data Meets Thresholds)
```bash
python3 ml_service/scripts/run_pipeline.py train --module partdna
python3 ml_service/scripts/run_pipeline.py promote --module partdna
python3 ml_service/scripts/run_pipeline.py rollback --module partdna
```

### Run Optional FastAPI Inference Server
```bash
cd ml_service
pip install -r requirements.txt
uvicorn ml_service.main:app --host 0.0.0.0 --port 8001
```
Set `ML_SERVICE_URL=http://127.0.0.1:8001` (and optionally `INDIQ_ML_INTERNAL_SECRET`) in `.env`.

---

## 6. Troubleshooting

- **`overallStatus` remains `awaiting_real_training_data`**: Expected when zero real (non-demo) labeled outcomes exist in `data/ml-events.ndjson`.
- **FastAPI `/health` shows `model_weights_loaded: false`**: Either no model artifact has been promoted yet, or the SHA-256 checksum/schema check failed. Express safely remains on `deterministic_ts`.
- **Train button disabled in UI**: `POST /api/ml/train`, `/promote`, and `/rollback` are strictly locked to verified Firebase Admin accounts (`requireAdminAuth`) and blocked for Demo Admin Sandbox sessions.
