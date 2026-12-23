# INDIQ Modular ML Service (`ml_service`)

INDIQ keeps its main React + Express application fast and dependency-light in TypeScript, while exposing a clean, optional ML microservice boundary (`ML_SERVICE_URL`).

## Honest ML Status
- **Production Default**: Deterministic TypeScript engineering spec matcher, capability constraint engine, and rule-based symptom triage (`/api/network-ops/search`).
- **Telemetry Pipeline**: Search queries, capability constraint matches, and RFQ conversions are logged without PII inside `NetworkOpsState.mlEvents` to build a real training corpus.
- **No Fake Metrics**: This repository does **not** report fabricated model accuracy, F1 scores, or trained neural embeddings without real labeled industrial feedback.

## Running Locally (Optional)
```bash
cd ml_service
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8001
```
Then set `ML_SERVICE_URL=http://127.0.0.1:8001` in `.env`. If the ML service is stopped or unreachable, Express automatically falls back to the deterministic TypeScript engine with zero UI breakage.
