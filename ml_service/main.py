from fastapi import FastAPI
from pydantic import BaseModel
import os
from typing import Any, Dict, List, Optional

app = FastAPI(
    title="INDIQ Modular ML Microservice",
    version="0.1.0",
    description="Optional ML inference boundary for PARTDNA, CAPACITYX, SERVICEGRAPH & LOADMESH. Falls back cleanly to TypeScript rule engine when offline.",
)


class RankRequest(BaseModel):
    query: str
    module: Optional[str] = "partdna"
    candidates: Optional[List[Dict[str, Any]]] = None


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "indiq-ml-service",
        "model_weights_loaded": False,
        "honest_status": "awaiting_real_training_data",
        "note": "No fabricated accuracy claims. Collects anonymized interaction logs via Node API and applies deterministic scoring baseline until FAISS/SentenceTransformer indexes are built from real plant transactions.",
    }


@app.post("/rank")
def rank(req: RankRequest) -> Dict[str, Any]:
    # Placeholder deterministic pass-through until real fine-tuned embeddings are trained on verified outcomes
    return {
        "backend": "fastapi_baseline_untrained",
        "module": req.module,
        "query": req.query,
        "weights_loaded": False,
        "calibrated_confidence": None,
        "note": "Baseline hook active; awaiting real labeled procurement/repair interaction data for trained reranking.",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("ML_PORT", "8001")))
