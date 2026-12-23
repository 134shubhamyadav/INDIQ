from __future__ import annotations

import math
import re
from typing import Dict, List, Tuple

from .config import FEATURE_SCHEMA_VERSION

MODULE_FEATURE_KEYS: Dict[str, List[str]] = {
    "partdna": [
        "deterministic_score_norm",
        "distance_proximity_score",
        "text_similarity",
        "exact_match_flag",
        "verified_identity_flag",
        "gst_verified_flag",
        "certification_count_norm",
        "historical_response_rate",
        "historical_on_time_rate",
        "historical_dispute_rate",
        "stock_freshness_score",
    ],
    "capacityx": [
        "deterministic_score_norm",
        "distance_proximity_score",
        "verified_identity_flag",
        "gst_verified_flag",
        "certification_count_norm",
        "historical_response_rate",
        "historical_on_time_rate",
        "weekly_hours_norm",
        "tolerance_margin_score",
        "lead_time_score",
    ],
    "surplusx": [
        "deterministic_score_norm",
        "distance_proximity_score",
        "text_similarity",
        "verified_identity_flag",
        "gst_verified_flag",
        "price_competitiveness",
        "surplus_freshness",
    ],
    "jobbridge": [
        "deterministic_score_norm",
        "distance_proximity_score",
        "verified_identity_flag",
        "gst_verified_flag",
        "certification_count_norm",
        "historical_response_rate",
        "historical_on_time_rate",
        "weekly_hours_norm",
        "tolerance_margin_score",
        "lead_time_score",
    ],
    "servicegraph": [
        "deterministic_score_norm",
        "distance_proximity_score",
        "text_similarity",
        "verified_identity_flag",
        "gst_verified_flag",
        "certification_count_norm",
        "historical_response_rate",
        "lead_time_score",
    ],
    "loadmesh": [
        "deterministic_score_norm",
        "distance_proximity_score",
        "verified_identity_flag",
        "gst_verified_flag",
        "historical_on_time_rate",
        "payload_utilization",
        "return_load_flag",
    ],
    "trustmesh": [
        "deterministic_score_norm",
        "verified_identity_flag",
        "gst_verified_flag",
        "certification_count_norm",
        "has_history_flag",
        "historical_response_rate",
        "historical_on_time_rate",
        "historical_dispute_rate",
    ],
}

DEFAULT_FEATURE_VALUES: Dict[str, float] = {
    "deterministic_score_norm": 0.5,
    "distance_proximity_score": 0.3,
    "text_similarity": 0.0,
    "exact_match_flag": 0.0,
    "verified_identity_flag": 0.0,
    "gst_verified_flag": 0.0,
    "certification_count_norm": 0.0,
    "has_history_flag": 0.0,
    "historical_response_rate": 0.5,  # Neutral prior: never penalize new unrated suppliers
    "historical_on_time_rate": 0.5,
    "historical_dispute_rate": 0.0,
    "stock_freshness_score": 0.25,
    "weekly_hours_norm": 0.2,
    "tolerance_margin_score": 0.5,
    "lead_time_score": 0.4,
    "price_competitiveness": 0.5,
    "surplus_freshness": 0.5,
    "payload_utilization": 0.5,
    "return_load_flag": 0.0,
}


def validate_feature_schema(schema_version: str) -> bool:
    return schema_version == FEATURE_SCHEMA_VERSION


def extract_feature_vector(module: str, raw_features: Dict[str, float]) -> List[float]:
    keys = MODULE_FEATURE_KEYS.get(module)
    if not keys:
        raise ValueError(f"Unsupported INDIQ module: {module}")
    vec: List[float] = []
    for k in keys:
        val = raw_features.get(k, DEFAULT_FEATURE_VALUES.get(k, 0.0))
        if val is None or not isinstance(val, (int, float)) or math.isnan(val) or math.isinf(val):
            val = DEFAULT_FEATURE_VALUES.get(k, 0.0)
        vec.append(float(max(-10.0, min(10.0, val))))
    return vec


def char_ngram_cosine_similarity(text_a: str, text_b: str, n: int = 3) -> float:
    """Lightweight deterministic character n-gram cosine similarity baseline."""
    def ngrams(text: str) -> Dict[str, int]:
        cleaned = re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()
        if not cleaned:
            return {}
        padded = f" {cleaned} "
        grams: Dict[str, int] = {}
        if len(padded) < n:
            grams[padded] = 1
            return grams
        for i in range(len(padded) - n + 1):
            g = padded[i : i + n]
            grams[g] = grams.get(g, 0) + 1
        return grams

    va = ngrams(text_a)
    vb = ngrams(text_b)
    if not va or not vb:
        return 0.0
    dot = sum(cnt * vb.get(g, 0) for g, cnt in va.items())
    na = math.sqrt(sum(c * c for c in va.values()))
    nb = math.sqrt(sum(c * c for c in vb.values()))
    if na <= 0 or nb <= 0:
        return 0.0
    return round(float(dot / (na * nb)), 4)


def compute_top_feature_contributions(
    module: str,
    weights: List[float],
    feature_vec: List[float],
    limit: int = 3,
) -> List[Dict[str, float | str]]:
    keys = MODULE_FEATURE_KEYS[module]
    items: List[Tuple[str, float, float]] = []
    for k, w, x in zip(keys, weights, feature_vec):
        items.append((k, round(float(w * x), 4), round(float(x), 4)))
    items.sort(key=lambda row: abs(row[1]), reverse=True)
    return [
        {"feature": name, "contribution": contrib, "value": val}
        for name, contrib, val in items[:limit]
    ]
