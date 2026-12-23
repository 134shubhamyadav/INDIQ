# INDIQ Modular ML Service (`ml_service`)

`ml_service` implements the complete Python dataset preparation, model training, offline evaluation, SHA-256 artifact registry, monitoring, and FastAPI inference runtime for all seven INDIQ modules (`partdna`, `capacityx`, `surplusx`, `jobbridge`, `servicegraph`, `loadmesh`, `trustmesh`).

## Honest ML Status Guarantees
- **Initial State**: Reports `model_weights_loaded: false`, `awaiting_real_training_data`, and `fastapi_baseline_untrained` until real production outcome records meet per-module thresholds and produce a checksum-verified artifact.
- **Demo Quarantine**: `isDemo: true` events and `pending_outcome` search impressions are strictly excluded from supervised training sets.
- **Zero-Downtime Deterministic Fallback**: When `ML_SERVICE_URL` is unset, FastAPI is offline, or no weights are loaded, Express (`server/mlGateway.ts`) keeps `mlBackendUsed: 'deterministic_ts'` and never marks `fastapi_ml`.

## CLI Commands (Linux / macOS / Windows PowerShell)

Run Python unit tests:
```bash
python3 -m unittest discover -s ml_service/tests -v
```

Validate dataset readiness across all modules:
```bash
python3 ml_service/scripts/run_pipeline.py validate --module all
```

Train and evaluate a module (when sufficient real production data exists):
```bash
python3 ml_service/scripts/run_pipeline.py train --module partdna
python3 ml_service/scripts/run_pipeline.py promote --module partdna
```

Run FastAPI server:
```bash
pip install -r ml_service/requirements.txt
uvicorn ml_service.main:app --host 0.0.0.0 --port 8001
```

See [`docs/ML_PLATFORM.md`](../docs/ML_PLATFORM.md) for architecture details, 5-gate model loading rules, and troubleshooting.
