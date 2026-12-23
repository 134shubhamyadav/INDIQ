from __future__ import annotations

import hashlib
import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from ..config import (
    EVENTS_NDJSON_PATH,
    FEATURE_SCHEMA_VERSION,
    MODELS_DIR,
    MODULE_CONFIGS,
    PROMOTION_MIN_AUC_GAIN,
    REGISTRY_PATH,
)
from ..datasets.pipeline import build_clean_dataset
from ..evaluation.evaluator import evaluate_against_baseline
from ..feature_engineering import MODULE_FEATURE_KEYS

try:
    import numpy as np  # type: ignore
    from sklearn.linear_model import LogisticRegression, Ridge  # type: ignore
    from sklearn.preprocessing import StandardScaler  # type: ignore
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False


def _standardize_fit(X: List[List[float]]) -> Tuple[List[float], List[float], List[List[float]]]:
    if SKLEARN_AVAILABLE:
        arr = np.asarray(X, dtype=float)
        scaler = StandardScaler()
        scaled = scaler.fit_transform(arr)
        means = [float(v) for v in scaler.mean_.tolist()]
        stds = [float(v) if abs(float(v)) > 1e-6 else 1.0 for v in scaler.scale_.tolist()]
        return means, stds, scaled.tolist()
    n = len(X)
    d = len(X[0])
    means = [sum(row[j] for row in X) / n for j in range(d)]
    stds = []
    for j in range(d):
        var = sum((row[j] - means[j]) ** 2 for row in X) / max(1, n)
        s = math.sqrt(var)
        stds.append(s if s > 1e-6 else 1.0)
    X_scaled = [[(row[j] - means[j]) / stds[j] for j in range(d)] for row in X]
    return means, stds, X_scaled


def _sigmoid(z: float) -> float:
    if z >= 30.0:
        return 1.0 - 1e-12
    if z <= -30.0:
        return 1e-12
    return 1.0 / (1.0 + math.exp(-z))


def _fit_pure_python_logreg(
    X_scaled: List[List[float]],
    y: List[int],
    l2_reg: float = 0.25,
    lr: float = 0.2,
    epochs: int = 350,
) -> Tuple[List[float], float]:
    n = len(X_scaled)
    d = len(X_scaled[0])
    w = [0.0] * d
    b = 0.0
    for _ in range(epochs):
        grad_w = [0.0] * d
        grad_b = 0.0
        for row, yi in zip(X_scaled, y):
            z = sum(wj * xj for wj, xj in zip(w, row)) + b
            p = _sigmoid(z)
            err = p - yi
            for j in range(d):
                grad_w[j] += err * row[j]
            grad_b += err
        for j in range(d):
            w[j] -= lr * ((grad_w[j] / n) + l2_reg * w[j] / n)
        b -= lr * (grad_b / n)
    return [round(val, 6) for val in w], round(b, 6)


def _fit_pure_python_ridge(
    X_scaled: List[List[float]],
    y_num: List[float],
    l2_reg: float = 0.5,
    lr: float = 0.05,
    epochs: int = 300,
) -> Tuple[List[float], float]:
    n = len(X_scaled)
    d = len(X_scaled[0])
    mean_y = sum(y_num) / max(1, n)
    w = [0.0] * d
    b = mean_y
    for _ in range(epochs):
        grad_w = [0.0] * d
        grad_b = 0.0
        for row, yi in zip(X_scaled, y_num):
            pred = sum(wj * xj for wj, xj in zip(w, row)) + b
            err = pred - yi
            for j in range(d):
                grad_w[j] += err * row[j]
            grad_b += err
        for j in range(d):
            w[j] -= lr * ((grad_w[j] / n) + l2_reg * w[j] / n)
        b -= lr * (grad_b / n)
    return [round(val, 6) for val in w], round(b, 6)


def _predict_linear_probs(
    X: List[List[float]],
    means: List[float],
    stds: List[float],
    weights: List[float],
    intercept: float,
) -> List[float]:
    probs: List[float] = []
    for row in X:
        z = sum(w * ((x - m) / s) for x, m, s, w in zip(row, means, stds, weights)) + intercept
        probs.append(round(_sigmoid(z), 6))
    return probs


def _predict_linear_reg(
    X: List[List[float]],
    means: List[float],
    stds: List[float],
    weights: List[float],
    intercept: float,
) -> List[float]:
    preds: List[float] = []
    for row in X:
        val = sum(w * ((x - m) / s) for x, m, s, w in zip(row, means, stds, weights)) + intercept
        preds.append(round(float(val), 4))
    return preds


def _load_registry_dict(registry_path: Path) -> Dict[str, Any]:
    if registry_path.exists():
        try:
            return json.loads(registry_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            pass
    return {"schemaVersion": FEATURE_SCHEMA_VERSION, "updatedAt": "", "modules": {}}


def _save_registry_dict(registry_path: Path, data: Dict[str, Any]) -> None:
    registry_path.parent.mkdir(parents=True, exist_ok=True)
    data["updatedAt"] = datetime.now(timezone.utc).isoformat()
    tmp = registry_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
    tmp.replace(registry_path)


def train_module_model(
    module: str,
    events_path: Path = EVENTS_NDJSON_PATH,
    models_dir: Path = MODELS_DIR,
    registry_path: Path = REGISTRY_PATH,
    auto_promote: bool = False,
    min_samples_override: Optional[int] = None,
) -> Dict[str, Any]:
    if module not in MODULE_CONFIGS:
        raise ValueError(f"Unsupported module: {module}")

    ds = build_clean_dataset(
        module=module,
        events_path=events_path,
        min_samples_override=min_samples_override,
    )

    registry = _load_registry_dict(registry_path)
    existing_mod = registry.get("modules", {}).get(module, {})

    if not ds.ready_for_training:
        updated_entry = {
            **existing_mod,
            "module": module,
            "modelName": f"indiq-{module}-ranker",
            "taskType": MODULE_CONFIGS[module].task_type,
            "status": ds.status,
            "modelWeightsLoaded": bool(existing_mod.get("modelWeightsLoaded", False)),
            "featureSchemaVersion": FEATURE_SCHEMA_VERSION,
            "lastError": None,
            "notes": ds.reason,
        }
        registry.setdefault("modules", {})[module] = updated_entry
        _save_registry_dict(registry_path, registry)
        return {
            "trained": False,
            "module": module,
            "status": ds.status,
            "reason": ds.reason,
            "dataset": {
                "totalProductionEvents": ds.total_production_events,
                "demoEventsExcluded": ds.demo_events_excluded,
                "labeledSamples": ds.positive_count + ds.negative_count,
                "positiveCount": ds.positive_count,
                "negativeCount": ds.negative_count,
                "uniqueGroups": ds.unique_groups,
                "pendingOutcomesExcluded": ds.pending_outcomes_excluded,
            },
        }

    X_train = [r["featureVector"] for r in ds.train_records]
    y_train = [int(r["label"]) for r in ds.train_records]
    X_eval = [r["featureVector"] for r in ds.eval_records]

    if len(set(y_train)) < 2:
        reason = f"Training split for {module} contains only one class; awaiting balanced real outcomes."
        registry.setdefault("modules", {})[module] = {
            **existing_mod,
            "module": module,
            "status": "insufficient_training_data",
            "notes": reason,
        }
        _save_registry_dict(registry_path, registry)
        return {"trained": False, "module": module, "status": "insufficient_training_data", "reason": reason}

    means, stds, X_train_scaled = _standardize_fit(X_train)

    if SKLEARN_AVAILABLE:
        clf = LogisticRegression(C=1.5, max_iter=500, random_state=42)
        clf.fit(X_train_scaled, y_train)
        weights = [round(float(v), 6) for v in clf.coef_[0].tolist()]
        intercept = round(float(clf.intercept_[0]), 6)
        algorithm = "sklearn.LogisticRegression(L2)"
    else:
        weights, intercept = _fit_pure_python_logreg(X_train_scaled, y_train)
        algorithm = "indiq.LogisticRegressionL2(stdlib)"

    # Optional regression head for continuous outcomes (surplus price / loadmesh delivery time)
    reg_head: Optional[Dict[str, Any]] = None
    reg_train_pairs = [
        (xs, float(r["numericOutcome"]))
        for xs, r in zip(X_train_scaled, ds.train_records)
        if isinstance(r.get("numericOutcome"), (int, float))
    ]
    if len(reg_train_pairs) >= 12:
        rx = [p[0] for p in reg_train_pairs]
        ry = [p[1] for p in reg_train_pairs]
        if SKLEARN_AVAILABLE:
            reg_model = Ridge(alpha=1.0)
            reg_model.fit(rx, ry)
            rw = [round(float(v), 6) for v in reg_model.coef_.tolist()]
            rb = round(float(reg_model.intercept_), 6)
        else:
            rw, rb = _fit_pure_python_ridge(rx, ry)
        reg_head = {
            "weights": rw,
            "intercept": rb,
            "sample_count": len(reg_train_pairs),
            "target_unit": "inr" if module == "surplusx" else "hours",
        }

    eval_scores = _predict_linear_probs(X_eval, means, stds, weights, intercept)

    reg_eval_true: List[float] = []
    reg_eval_pred: List[float] = []
    if reg_head:
        for r, row in zip(ds.eval_records, X_eval):
            if isinstance(r.get("numericOutcome"), (int, float)):
                reg_eval_true.append(float(r["numericOutcome"]))
                reg_eval_pred.extend(
                    _predict_linear_reg([row], means, stds, reg_head["weights"], reg_head["intercept"])
                )

    metrics = evaluate_against_baseline(
        eval_records=ds.eval_records,
        model_scores=eval_scores,
        promotion_threshold=PROMOTION_MIN_AUC_GAIN,
        reg_true=reg_eval_true or None,
        reg_pred=reg_eval_pred or None,
    )

    version_tag = f"v{datetime.now(timezone.utc).strftime('%Y%m%d.%H%M%S')}"
    artifact_dir = (models_dir / module / version_tag).resolve()
    if not str(artifact_dir).startswith(str(models_dir.resolve())):
        raise ValueError("Unsafe artifact path outside MODELS_DIR")
    artifact_dir.mkdir(parents=True, exist_ok=True)

    trained_at = datetime.now(timezone.utc).isoformat()
    artifact_payload = {
        "model_name": f"indiq-{module}-ranker",
        "model_version": version_tag,
        "module": module,
        "algorithm": algorithm,
        "dataset_version": ds.dataset_version,
        "dataset_checksum": ds.dataset_checksum,
        "feature_schema_version": FEATURE_SCHEMA_VERSION,
        "feature_keys": MODULE_FEATURE_KEYS[module],
        "scaler_means": [round(m, 6) for m in means],
        "scaler_stds": [round(s, 6) for s in stds],
        "weights": weights,
        "intercept": intercept,
        "regression_head": reg_head,
        "training_sample_count": len(ds.train_records),
        "eval_sample_count": len(ds.eval_records),
        "metrics": metrics,
        "trained_at": trained_at,
    }

    artifact_bytes = json.dumps(artifact_payload, indent=2, sort_keys=True).encode("utf-8")
    artifact_checksum = hashlib.sha256(artifact_bytes).hexdigest()
    artifact_file = artifact_dir / "model.json"
    artifact_file.write_bytes(artifact_bytes)

    manifest_file = artifact_dir / "manifest.json"
    manifest_file.write_text(
        json.dumps(
            {
                "model_name": artifact_payload["model_name"],
                "model_version": version_tag,
                "module": module,
                "artifact_file": "model.json",
                "sha256": artifact_checksum,
                "feature_schema_version": FEATURE_SCHEMA_VERSION,
                "trained_at": trained_at,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    meets_threshold = bool(metrics.get("baselineComparison", {}).get("meetsPromotionThreshold", False))
    current_active_version = existing_mod.get("modelVersion")
    promote_now = bool(auto_promote and meets_threshold)

    prev_version = current_active_version if (promote_now and current_active_version) else existing_mod.get("previousVersion")
    next_active_version = version_tag if (promote_now or not current_active_version) else current_active_version
    next_checksum = artifact_checksum if next_active_version == version_tag else existing_mod.get("artifactChecksum")

    new_status = "ready" if promote_now else "trained"

    registry.setdefault("modules", {})[module] = {
        "module": module,
        "modelName": artifact_payload["model_name"],
        "taskType": MODULE_CONFIGS[module].task_type,
        "modelVersion": next_active_version,
        "previousVersion": prev_version,
        "candidateVersion": version_tag,
        "candidateChecksum": artifact_checksum,
        "status": new_status,
        "modelWeightsLoaded": promote_now,
        "datasetVersion": ds.dataset_version,
        "featureSchemaVersion": FEATURE_SCHEMA_VERSION,
        "trainingSampleCount": len(ds.train_records),
        "evalSampleCount": len(ds.eval_records),
        "artifactChecksum": next_checksum,
        "trainedAt": trained_at,
        "lastInferenceAt": existing_mod.get("lastInferenceAt"),
        "lastError": None,
        "metrics": metrics,
        "promotionEligible": meets_threshold,
        "notes": (
            f"Trained {version_tag} ({algorithm}) on {len(ds.train_records)} samples, evaluated on {len(ds.eval_records)} held-out group samples. "
            + ("Promoted to active serving." if promote_now else "Awaiting promotion approval or baseline gain check.")
        ),
    }
    _save_registry_dict(registry_path, registry)

    return {
        "trained": True,
        "module": module,
        "model_version": version_tag,
        "algorithm": algorithm,
        "artifact_checksum": artifact_checksum,
        "artifact_path": str(artifact_file),
        "training_sample_count": len(ds.train_records),
        "eval_sample_count": len(ds.eval_records),
        "metrics": metrics,
        "promotion_eligible": meets_threshold,
        "promoted": promote_now,
        "status": new_status,
    }
