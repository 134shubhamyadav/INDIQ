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
- **Verified Outcome Authenticity & Strict Label Policy**:
  - `POST /api/ml/feedback` uses a strict Zod schema (`VerifiedOutcomeClaimSchema`) accepting only `entityType` (`rfq`, `quotation`, `order`, `service_rfq`, `service_quote`, `repair_request`, `express_hold`, `surplus_request`), `entityId`, `outcome` (`positive` or `negative`), explicit `outcomeReason`, and optional `module`, `notes`, `completionDays`, `priceVariancePct`. Client-supplied `features`, `groupId`, raw `supplierId`, or `actorId` overrides are rejected (`HTTP 400`).
  - `server/mlOutcomeVerifier.ts` verifies the referenced entity against server-side Express/Firestore records, authenticates buyer/provider/admin participation, and enforces business state rules:
    - **Positive (`label=1`, `trainingEligible=true`)**: Only verified accepted/completed/delivered/fulfilled business states.
    - **Negative (`label=0`, `trainingEligible=true`)**: Only explicit supplier non-fulfillment, confirmed quote rejection/declined, or buyer-confirmed defect/breach/no-show. Unanswered open RFQs (`open`/`submitted`) and search impressions are **never** marked negative (`HTTP 409`).
    - **Cancelled (`cancelled`, `trainingEligible=false`)**: Tracked in monitoring metrics but quarantined from binary supervised training.
    - **Disputed / Pending / Unknown / Manual Verification Required (`trainingEligible=false`)**: Events disputed via `POST /api/ml/outcomes/:eventId/dispute`, unverified free-text supplier quotes (`manual_verification_required`), and `pending_outcome` impressions are excluded from training datasets and surfaced in `GET /api/ml/outcomes/review-queue` (strict Firebase Admin only).
- **Tamper-Evident Ledger & Non-Overwrite Reconciliation**:
  - Every event carries a deterministic SHA-256 `integrityHash` (`computeEventIntegrityHash` in TS and Python). `ml_service/datasets/pipeline.py` recomputes the hash and quarantines any modified or malformed record (`tampered_excluded`).
  - Initial verified outcomes are immutable against contradictory duplicate claims (`OutcomeConflictError` -> `HTTP 409`). Disputes and admin corrections (`POST /api/ml/outcomes/:eventId/correct`, strict admin only) append separate `outcome_dispute` / `outcome_correction` records; Python dataset extraction reconciles by `transactionKey`/`eventId` without overwriting initial facts.
  - `NdjsonFileLedgerStorage` guards writes via exclusive `wx` lockfile + atomic temp-file/append operations behind a pluggable `MlLedgerStorage` interface (`server/mlEventStore.ts`), allowing straightforward replacement with a multi-replica Postgres/Cloud SQL adapter for horizontal scaling.
- **PII Redaction & Stable Pseudonymization**: Queries are sanitized via regex (`[email]`, `[phone]`, `[gstin]`), and actor identifiers use HMAC-SHA256 (`ML_PSEUDONYM_SALT`). In `NODE_ENV=production`, `server.ts` fails closed on boot if `ML_PSEUDONYM_SALT` is missing, placeholder, or `< 16` chars so pseudonyms remain deterministic across restarts.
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
Set `ML_SERVICE_URL=http://127.0.0.1:8001` and `INDIQ_ML_INTERNAL_SECRET` (`>= 16` chars in production) in `.env`. Note: direct `POST /feedback` on FastAPI is intentionally disabled (`HTTP 403`); all outcome submissions must pass Express transaction verification (`POST /api/ml/feedback`).

---

## 6. API Keys, Credentials & Zero-Cost Local Execution Policy

INDIQ's ML training, evaluation, model registry, and inference pipelines are built **100% on free, open-source, locally executable tools** (`scikit-learn`, `pandas`, `numpy`, `FastAPI`, plus zero-dependency TypeScript/Python fallbacks):

- **Zero Paid LLM / AI API Dependencies**: No OpenAI, Anthropic/Claude, Cohere, or paid third-party ML inference APIs exist anywhere in the codebase.
- **100% Local Training & Inference**: Dataset building (`ml_service/datasets/pipeline.py`), training (`ml_service/training/trainer.py`), evaluation (`ml_service/evaluation/evaluator.py`), and serving (`ml_service/main.py`) run locally on your machine with zero outbound API calls.
- **Strict Secret Hygiene**: No API keys, database passwords, or signing secrets are hardcoded or bundled into `src/` frontend code. All credentials are read from server-side `process.env` / `os.environ` (with `firebase-applet-config.json` holding only standard public Firebase Web App routing identifiers).

### Environment Variable Reference

| Variable | Required? | Cost / Tier | Why Needed & Behavior When Unset |
| :--- | :--- | :--- | :--- |
| **ML Stack (`scikit-learn`, `pandas`, `numpy`, `FastAPI`)** | Built-in (`ml_service/`) | **Free / Open-Source** | Powers local dataset validation, feature scaling, training, evaluation, and FastAPI `/rank` inference. Works 100% offline. |
| `ML_SERVICE_URL` | Optional | **Free (Local)** | URL of local Python FastAPI server (e.g. `http://127.0.0.1:8001`). When unset or offline, Express uses the deterministic TypeScript engine (`mlBackendUsed: 'deterministic_ts'`) and honestly marks FastAPI as offline rather than faking `fastapi_ml`. |
| `INDIQ_ML_INTERNAL_SECRET` | **Required in Prod** (when FastAPI enabled) | **Free (Local)** | Shared bearer/header secret (`>= 16` chars) between Express (`server/mlGateway.ts`) and FastAPI (`ml_service/main.py`). FastAPI fails closed (`503`) in `NODE_ENV=production` if unset or placeholder. |
| `ML_PSEUDONYM_SALT` | **Required in Prod** | **Free (Local)** | HMAC-SHA256 salt (`>= 16` chars) for pseudonymizing actor IDs in `ml-events.ndjson`. Express fails closed on boot in `NODE_ENV=production` if missing/weak; uses deterministic dev fallback in `development`/`test`. |
| `FIREBASE_API_KEY` + `firebase-applet-config.json` | Existing Firebase Auth/DB | **Free Spark tier** (GCP project) | Authenticates users and backs Firestore persistence. Server checks `process.env.FIREBASE_API_KEY` first before reading the public Web API key from `firebase-applet-config.json` (`server.ts` `/api/auth/firebase-signin`). |
| `GEMINI_API_KEY` | Strictly Optional (Server-side only) | **Free tier** via Google AI Studio (`aistudio.google.com`) | Optional enhancement for free-text part query normalization, line-down text classification, and handwritten stock-register photo OCR (`/api/inventory/parse-messy`). Text/PDF/CSV/ML matching work locally without it; photo OCR explicitly returns HTTP 400 (`GEMINI_API_KEY` required) instead of returning fake OCR data. |
| `DEMO_SESSION_SECRET` / `DEMO_SESSION_PASSCODE` | **Required in Prod** (`DEMO_SESSION_SECRET`) | **Free (Local)** | Signs HMAC-SHA256 Demo Sandbox tokens (`>= 16` chars required in `NODE_ENV=production`) and gates Demo Admin preview login. |
| `WEBHOOK_SIGNING_SECRET` | Optional | **Free (Local)** | Signs outbound webhook payloads (`src/lib/webhookDispatcher.ts`). Uses a per-boot CSPRNG secret if unset. |
| `POSTGRES_PASSWORD` | Optional (Docker Compose only) | **Free (Self-hosted)** | Required only if launching optional local Postgres via `docker-compose.yml` (`${POSTGRES_PASSWORD:?}`). Not used by default runtime. |

---

## 7. Troubleshooting

- **`overallStatus` remains `awaiting_real_training_data`**: Expected when zero real (non-demo) labeled outcomes exist in `data/ml-events.ndjson`.
- **FastAPI `/health` shows `model_weights_loaded: false`**: Either no model artifact has been promoted yet, or the SHA-256 checksum/schema check failed. Express safely remains on `deterministic_ts`.
- **Train / Review Queue / Outcome Correction buttons return HTTP 403**: `POST /api/ml/train`, `/promote`, `/rollback`, `/outcomes/:eventId/correct`, and `GET /api/ml/outcomes/review-queue` are strictly locked to verified Firebase Admin accounts (`requireStrictAdmin`) and blocked for Demo Admin Sandbox sessions.
- **Production boot aborts immediately (`Production ML/security configuration invalid`)**: Ensure `ML_PSEUDONYM_SALT`, `DEMO_SESSION_SECRET`, and (if `ML_SERVICE_URL` is configured) `INDIQ_ML_INTERNAL_SECRET` are set to non-placeholder secrets of at least 16 characters.

