from __future__ import annotations

import time
from typing import Any, Dict, List

from .feature_engineering import (
    char_ngram_cosine_similarity,
    compute_top_feature_contributions,
    extract_feature_vector,
    validate_feature_schema,
)
from .model_loader import ModelRegistryLoader
from .monitoring.monitor import MlRuntimeMonitor
from .schemas import PredictRequest, RankRequest


class MlInferenceEngine:
    def __init__(self, loader: ModelRegistryLoader, monitor: MlRuntimeMonitor) -> None:
        self.loader = loader
        self.monitor = monitor

    def rank_candidates(self, req: RankRequest) -> Dict[str, Any]:
        started = time.perf_counter()
        module = req.module

        if not validate_feature_schema(req.feature_schema_version):
            self.monitor.record_error()
            raise ValueError(f"Incompatible feature schema '{req.feature_schema_version}'")

        model = self.loader.loaded_models.get(module)
        candidates = req.candidates or []

        if model is None:
            # Honest untrained baseline pass-through (never promote ineligible candidates)
            sorted_cands = sorted(
                candidates,
                key=lambda c: (1 if c.eligible else 0, float(c.deterministic_score)),
                reverse=True,
            )
            ranked_out = [
                {
                    "candidate_id": c.candidate_id,
                    "eligible": bool(c.eligible),
                    "ml_score": None,
                    "deterministic_score": float(c.deterministic_score),
                    "explanation": (
                        "Ineligible under deterministic engineering constraints."
                        if not c.eligible
                        else "Deterministic baseline order preserved; trained ML weights are not yet loaded."
                    ),
                    "top_factors": [],
                }
                for c in sorted_cands
            ]
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
            self.monitor.record_inference(used_trained_weights=False, latency_ms=elapsed_ms)
            return {
                "backend": "fastapi_baseline_untrained",
                "module": module,
                "model_name": f"indiq-{module}-ranker",
                "model_version": None,
                "weights_loaded": False,
                "model_loaded": False,
                "status": self.loader.load_errors.get(module) or "awaiting_real_training_data",
                "inference_ms": elapsed_ms,
                "ranked_candidates": ranked_out,
                "note": "No trained model artifact loaded for this module; deterministic order preserved.",
            }

        eligible_scored: List[Dict[str, Any]] = []
        ineligible_list: List[Dict[str, Any]] = []

        for c in candidates:
            if not c.eligible:
                ineligible_list.append(
                    {
                        "candidate_id": c.candidate_id,
                        "eligible": False,
                        "ml_score": None,
                        "deterministic_score": float(c.deterministic_score),
                        "explanation": "Excluded from ML promotion by hard deterministic eligibility rules.",
                        "top_factors": [],
                    }
                )
                continue

            feats = dict(c.features or {})
            if "text_similarity" not in feats and req.query and c.text_summary:
                feats["text_similarity"] = char_ngram_cosine_similarity(req.query, c.text_summary)
            vec = extract_feature_vector(module, feats)
            score = round(model.predict_score(vec), 4)
            factors = compute_top_feature_contributions(module, model.weights, vec)
            top_desc = ", ".join(f"{f['feature']} ({f['contribution']:+.2f})" for f in factors[:2])
            eligible_scored.append(
                {
                    "candidate_id": c.candidate_id,
                    "eligible": True,
                    "ml_score": score,
                    "deterministic_score": float(c.deterministic_score),
                    "explanation": f"ML ranking v{model.model_version} score {score:.3f} driven by {top_desc}.",
                    "top_factors": factors,
                }
            )

        eligible_scored.sort(
            key=lambda item: (float(item["ml_score"] or 0.0), float(item["deterministic_score"])),
            reverse=True,
        )
        ineligible_list.sort(key=lambda item: float(item["deterministic_score"]), reverse=True)

        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
        self.monitor.record_inference(used_trained_weights=True, latency_ms=elapsed_ms)

        return {
            "backend": "fastapi_ml",
            "module": module,
            "model_name": model.model_name,
            "model_version": model.model_version,
            "weights_loaded": True,
            "model_loaded": True,
            "status": "ready",
            "inference_ms": elapsed_ms,
            "ranked_candidates": eligible_scored + ineligible_list,
            "note": f"Ranked {len(eligible_scored)} eligible candidates with verified {model.model_name}@{model.model_version}.",
        }

    def predict_task(self, req: PredictRequest) -> Dict[str, Any]:
        started = time.perf_counter()
        module = req.module
        model = self.loader.loaded_models.get(module)

        advisory_msg = (
            "ADVISORY ONLY: Machine repair recommendations are not a confirmed mechanical diagnosis. Follow LOTO (Lockout/Tagout) isolation before inspection."
            if module == "servicegraph"
            else None
        )

        if model is None:
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
            self.monitor.record_inference(used_trained_weights=False, latency_ms=elapsed_ms)
            return {
                "backend": "fastapi_baseline_untrained",
                "module": module,
                "task": req.task,
                "model_version": None,
                "weights_loaded": False,
                "prediction": None,
                "label": "awaiting_real_training_data",
                "uncertainty": None,
                "advisory_disclaimer": advisory_msg,
                "explanation": "Prediction unavailable until sufficient real labeled production outcomes are trained for this module.",
            }

        vec = extract_feature_vector(module, req.features or {})
        if req.task in ("lead_time_days", "surplus_price_inr"):
            reg_val = model.predict_regression(vec)
            if reg_val is None:
                elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
                self.monitor.record_inference(used_trained_weights=False, latency_ms=elapsed_ms)
                return {
                    "backend": "fastapi_baseline_untrained",
                    "module": module,
                    "task": req.task,
                    "model_version": model.model_version,
                    "weights_loaded": True,
                    "prediction": None,
                    "label": "insufficient_regression_targets",
                    "uncertainty": {
                        "data_source": "indiq_production_outcomes",
                        "prediction_date": model.loaded_at,
                        "limitations": "Insufficient numeric outcomes (requires >= 12 labeled orders/quotes) to calibrate regression head without fabrication.",
                    },
                    "advisory_disclaimer": advisory_msg,
                    "explanation": "Classification ranker loaded, but numeric regression head awaits real continuous target labels.",
                }

            bounded_val = round(max(1.0, reg_val), 2)
            uncertainty = {
                "data_source": "indiq_production_outcomes",
                "prediction_date": model.loaded_at,
                "sample_count": model.regression_head.get("sample_count") if model.regression_head else 0,
                "limitations": "Estimated from historical INDIQ production records; verify live vendor quote before PO commitment.",
            }
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
            self.monitor.record_inference(used_trained_weights=True, latency_ms=elapsed_ms)
            return {
                "backend": "fastapi_ml",
                "module": module,
                "task": req.task,
                "model_version": model.model_version,
                "weights_loaded": True,
                "prediction": bounded_val,
                "label": "estimated",
                "uncertainty": uncertainty,
                "advisory_disclaimer": advisory_msg,
                "explanation": f"Predicted {req.task}={bounded_val} using verified regression head on {model.model_version}.",
            }

        prob = round(model.predict_score(vec), 4)
        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
        self.monitor.record_inference(used_trained_weights=True, latency_ms=elapsed_ms)
        return {
            "backend": "fastapi_ml",
            "module": module,
            "task": req.task,
            "model_version": model.model_version,
            "weights_loaded": True,
            "prediction": prob,
            "label": "favorable_match" if prob >= 0.5 else "low_confidence_match",
            "uncertainty": {
                "data_source": "indiq_production_outcomes",
                "prediction_date": model.loaded_at,
                "limitations": "Probability score subject to hard deterministic compatibility rules.",
            },
            "advisory_disclaimer": advisory_msg,
            "explanation": f"Calibrated match probability {prob:.3f} from {model.model_name}@{model.model_version}.",
        }
