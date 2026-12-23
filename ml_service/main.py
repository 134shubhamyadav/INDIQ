from __future__ import annotations

import hmac
import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import FastAPI, Header, HTTPException

from .config import EVENTS_NDJSON_PATH, FEATURE_SCHEMA_VERSION, SUPPORTED_MODULES
from .inference import MlInferenceEngine
from .model_loader import ModelRegistryLoader
from .monitoring.monitor import MlRuntimeMonitor
from .schemas import FeedbackRequest, PredictRequest, PredictResponse, RankRequest, RankResponse

app = FastAPI(
    title="INDIQ Modular ML Microservice",
    version="1.0.0",
    description="Evidence-backed ML inference boundary for PARTDNA, CAPACITYX, SURPLUSX, JOBBRIDGE, SERVICEGRAPH, LOADMESH & TRUSTMESH.",
)

loader = ModelRegistryLoader()
loader.reload_all()
monitor = MlRuntimeMonitor()
engine = MlInferenceEngine(loader=loader, monitor=monitor)


def _check_internal_auth(x_ml_secret: Optional[str]) -> None:
    expected = (os.getenv("INDIQ_ML_INTERNAL_SECRET") or "").strip()
    if expected:
        if not x_ml_secret or not hmac.compare_digest(x_ml_secret, expected):
            raise HTTPException(status_code=401, detail="Unauthorized ML internal secret.")


@app.get("/health")
def health() -> Dict[str, Any]:
    loaded_names = [m.model_name for m in loader.loaded_models.values()]
    loaded_versions = {mod: m.model_version for mod, m in loader.loaded_models.items()}
    any_loaded = len(loader.loaded_models) > 0
    has_errors = len(loader.load_errors) > 0

    if any_loaded and not has_errors:
        overall_status = "ready"
    elif any_loaded and has_errors:
        overall_status = "degraded"
    elif has_errors:
        overall_status = "model_load_failed"
    else:
        overall_status = "awaiting_real_training_data"

    return {
        "status": "ok",
        "service": "indiq-ml-service",
        "ml_lifecycle_status": overall_status,
        "honest_status": overall_status,
        "model_weights_loaded": any_loaded,
        "loaded_models": loaded_names,
        "loaded_versions": loaded_versions,
        "artifact_validation_status": "verified" if any_loaded else ("failed" if has_errors else "none_registered"),
        "feature_schema_version": FEATURE_SCHEMA_VERSION,
        "backend": "fastapi_ml" if any_loaded else "fastapi_baseline_untrained",
        "last_successful_model_load": loader.last_reload_at,
        "failure_reasons": loader.load_errors,
    }


@app.get("/models")
def models() -> Dict[str, Any]:
    reg = loader.read_registry()
    return {
        "feature_schema_version": FEATURE_SCHEMA_VERSION,
        "supported_modules": list(SUPPORTED_MODULES),
        "loaded_modules": list(loader.loaded_models.keys()),
        "registry": reg.get("modules", {}),
    }


@app.post("/rank", response_model=RankResponse)
def rank(req: RankRequest, x_ml_secret: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    _check_internal_auth(x_ml_secret)
    try:
        return engine.rank_candidates(req)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest, x_ml_secret: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    _check_internal_auth(x_ml_secret)
    return engine.predict_task(req)


@app.post("/feedback")
def feedback(req: FeedbackRequest, x_ml_secret: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    _check_internal_auth(x_ml_secret)
    monitor.record_feedback()
    if req.is_demo:
        return {
            "recorded": True,
            "stored_for_training": False,
            "reason": "Demo sandbox feedback is strictly isolated from production ML training logs.",
        }

    EVENTS_NDJSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    record = {
        "eventId": req.event_id or f"mlfb-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "schemaVersion": FEATURE_SCHEMA_VERSION,
        "eventCategory": "module_outcome",
        "eventType": "explicit_outcome_feedback",
        "module": req.module,
        "actorPseudoId": "ml_feedback_api",
        "groupId": req.group_id,
        "supplierId": req.supplier_id,
        "outcomeStatus": req.outcome_status,
        "numericOutcome": req.numeric_outcome,
        "outcomeReason": req.outcome_reason,
        "backendUsed": "fastapi_ml" if req.module in loader.loaded_models else "deterministic_ts",
        "isDemo": False,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    with EVENTS_NDJSON_PATH.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record) + "\n")

    return {"recorded": True, "stored_for_training": True, "eventId": record["eventId"]}


@app.get("/metrics")
def metrics() -> Dict[str, Any]:
    return {
        "service": "indiq-ml-service",
        "loaded_model_count": len(loader.loaded_models),
        "runtime": monitor.snapshot(),
    }


@app.post("/reload")
def reload_models(x_ml_secret: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    _check_internal_auth(x_ml_secret)
    return loader.reload_all()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("ML_PORT", "8001")))
