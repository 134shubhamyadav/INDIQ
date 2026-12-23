from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

try:
    from pydantic import BaseModel, Field, field_validator
    PYDANTIC_AVAILABLE = True
except ImportError:  # pragma: no cover - fallback for stdlib-only minimal test environments
    PYDANTIC_AVAILABLE = False

    class BaseModel:  # type: ignore[no-redef]
        def __init__(self, **data: Any) -> None:
            for k, v in data.items():
                setattr(self, k, v)

        def model_dump(self) -> Dict[str, Any]:
            return dict(self.__dict__)

    def Field(default: Any = None, **_: Any) -> Any:  # type: ignore[no-redef]
        return default

    def field_validator(*_: Any, **__: Any):  # type: ignore[no-redef]
        def decorator(fn: Any) -> Any:
            return fn
        return decorator


VALID_MODULES = (
    "partdna",
    "capacityx",
    "surplusx",
    "jobbridge",
    "servicegraph",
    "loadmesh",
    "trustmesh",
)


class CandidateRecord(BaseModel):
    candidate_id: str
    eligible: bool = True
    deterministic_score: float = 0.0
    features: Dict[str, float] = Field(default_factory=dict)
    text_summary: Optional[str] = None


class RankRequest(BaseModel):
    module: Literal["partdna", "capacityx", "surplusx", "jobbridge", "servicegraph", "loadmesh", "trustmesh"] = "partdna"
    query: str = ""
    candidates: List[CandidateRecord] = Field(default_factory=list)
    constraints: Dict[str, Any] = Field(default_factory=dict)
    feature_schema_version: str = "indiq-features-v1"


class RankedCandidateOut(BaseModel):
    candidate_id: str
    eligible: bool
    ml_score: Optional[float] = None
    deterministic_score: float
    explanation: str
    top_factors: List[Dict[str, Any]] = Field(default_factory=list)


class RankResponse(BaseModel):
    backend: Literal["fastapi_ml", "fastapi_baseline_untrained"]
    module: str
    model_name: str
    model_version: Optional[str] = None
    weights_loaded: bool
    model_loaded: bool
    status: str
    inference_ms: float
    ranked_candidates: List[RankedCandidateOut]
    note: str


class PredictRequest(BaseModel):
    module: Literal["partdna", "capacityx", "surplusx", "jobbridge", "servicegraph", "loadmesh", "trustmesh"]
    task: Literal["compatibility_score", "lead_time_days", "surplus_price_inr", "repair_category", "trust_reliability"]
    features: Dict[str, float] = Field(default_factory=dict)
    query: str = ""
    context: Dict[str, Any] = Field(default_factory=dict)


class PredictResponse(BaseModel):
    backend: Literal["fastapi_ml", "fastapi_baseline_untrained"]
    module: str
    task: str
    model_version: Optional[str] = None
    weights_loaded: bool
    prediction: Optional[float] = None
    label: Optional[str] = None
    uncertainty: Optional[Dict[str, Any]] = None
    advisory_disclaimer: Optional[str] = None
    explanation: str


class FeedbackRequest(BaseModel):
    event_id: Optional[str] = None
    module: Literal["partdna", "capacityx", "surplusx", "jobbridge", "servicegraph", "loadmesh", "trustmesh"]
    group_id: str
    supplier_id: Optional[str] = None
    outcome_status: Literal["positive", "negative", "cancelled", "disputed"]
    numeric_outcome: Optional[float] = None
    outcome_reason: Optional[str] = None
    is_demo: bool = False
