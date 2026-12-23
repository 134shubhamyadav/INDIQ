from __future__ import annotations

import hmac
import os
from typing import Any, Dict, Optional

from fastapi import FastAPI, Header, HTTPException

from .config import FEATURE_SCHEMA_VERSION, SUPPORTED_MODULES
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
    is_prod = os.getenv("NODE_ENV") == "production" or os.getenv("INDIQ_ENV") == "production"
    if is_prod and (not expected or len(expected) < 16):
        raise HTTPException(
            status_code=503,
            detail="ML service internal authentication is not configured safely for production.",
        )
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
def feedback(_req: FeedbackRequest, x_ml_secret: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    _check_internal_auth(x_ml_secret)
    raise HTTPException(
        status_code=403,
        detail="Direct unverified /feedback writes are disabled. Submit transaction-verified outcomes via Express POST /api/ml/feedback.",
    )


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
