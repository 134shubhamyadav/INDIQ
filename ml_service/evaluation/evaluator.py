from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

try:
    from sklearn.metrics import (  # type: ignore
        brier_score_loss,
        f1_score,
        precision_score,
        recall_score,
        roc_auc_score,
    )

    SKLEARN_METRICS_AVAILABLE = True
except ImportError:
    SKLEARN_METRICS_AVAILABLE = False


def compute_roc_auc(y_true: List[int], y_scores: List[float]) -> Optional[float]:
    positives = [s for y, s in zip(y_true, y_scores) if y == 1]
    negatives = [s for y, s in zip(y_true, y_scores) if y == 0]
    if not positives or not negatives:
        return None
    if SKLEARN_METRICS_AVAILABLE:
        return round(float(roc_auc_score(y_true, y_scores)), 4)
    wins = 0.0
    total_pairs = len(positives) * len(negatives)
    for p in positives:
        for n in negatives:
            if p > n:
                wins += 1.0
            elif p == n:
                wins += 0.5
    return round(wins / total_pairs, 4)


def compute_classification_metrics(
    y_true: List[int],
    y_scores: List[float],
    threshold: float = 0.5,
) -> Dict[str, Optional[float]]:
    if not y_true:
        return {"precision": None, "recall": None, "f1_score": None, "brier_score": None, "calibration_error": None}

    if SKLEARN_METRICS_AVAILABLE:
        y_pred = [1 if s >= threshold else 0 for s in y_scores]
        precision = round(float(precision_score(y_true, y_pred, zero_division=0)), 4)
        recall = round(float(recall_score(y_true, y_pred, zero_division=0)), 4)
        f1 = round(float(f1_score(y_true, y_pred, zero_division=0)), 4)
        brier = round(float(brier_score_loss(y_true, y_scores)), 4)
    else:
        tp = sum(1 for y, s in zip(y_true, y_scores) if y == 1 and s >= threshold)
        fp = sum(1 for y, s in zip(y_true, y_scores) if y == 0 and s >= threshold)
        fn = sum(1 for y, s in zip(y_true, y_scores) if y == 1 and s < threshold)

        precision = round(tp / (tp + fp), 4) if (tp + fp) > 0 else 0.0
        recall = round(tp / (tp + fn), 4) if (tp + fn) > 0 else 0.0
        f1 = round((2 * precision * recall) / (precision + recall), 4) if (precision + recall) > 0 else 0.0
        brier = round(sum((s - y) ** 2 for y, s in zip(y_true, y_scores)) / len(y_true), 4)

    # 5-bin Expected Calibration Error (ECE)
    ece = 0.0
    for b in range(5):
        lo, hi = b * 0.2, (b + 1) * 0.2
        in_bin = [
            (y, s)
            for y, s in zip(y_true, y_scores)
            if (lo <= s < hi) or (b == 4 and s == 1.0)
        ]
        if not in_bin:
            continue
        acc = sum(y for y, _ in in_bin) / len(in_bin)
        conf = sum(s for _, s in in_bin) / len(in_bin)
        ece += (len(in_bin) / len(y_true)) * abs(acc - conf)

    return {
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
        "brier_score": brier,
        "calibration_error": round(ece, 4),
    }


def compute_ranking_metrics(
    records: List[Dict[str, Any]],
    scores: List[float],
    k_prec: int = 3,
    k_ndcg: int = 5,
) -> Dict[str, Optional[float]]:
    grouped: Dict[str, List[Tuple[float, int]]] = {}
    for rec, score in zip(records, scores):
        gid = str(rec["groupId"])
        grouped.setdefault(gid, []).append((score, int(rec["label"])))

    valid_groups = [rows for rows in grouped.values() if any(lbl == 1 for _, lbl in rows)]
    if not valid_groups:
        return {"precision_at_3": None, "recall_at_3": None, "ndcg_at_5": None}

    p_sum = 0.0
    r_sum = 0.0
    ndcg_sum = 0.0

    for rows in valid_groups:
        ranked = sorted(rows, key=lambda x: x[0], reverse=True)
        total_pos = sum(lbl for _, lbl in ranked)

        top_k = ranked[:k_prec]
        hits_k = sum(lbl for _, lbl in top_k)
        p_sum += hits_k / min(k_prec, len(ranked))
        r_sum += hits_k / total_pos if total_pos > 0 else 0.0

        # NDCG@5
        dcg = sum(lbl / math.log2(idx + 2) for idx, (_, lbl) in enumerate(ranked[:k_ndcg]))
        ideal = sorted((lbl for _, lbl in ranked), reverse=True)[:k_ndcg]
        idcg = sum(lbl / math.log2(idx + 2) for idx, lbl in enumerate(ideal))
        ndcg_sum += (dcg / idcg) if idcg > 0 else 0.0

    n = len(valid_groups)
    return {
        "precision_at_3": round(p_sum / n, 4),
        "recall_at_3": round(r_sum / n, 4),
        "ndcg_at_5": round(ndcg_sum / n, 4),
    }


def compute_regression_metrics(
    y_true: List[float],
    y_pred: List[float],
) -> Dict[str, Optional[float]]:
    if not y_true or len(y_true) != len(y_pred):
        return {"mae": None, "rmse": None}
    n = len(y_true)
    mae = sum(abs(a - b) for a, b in zip(y_true, y_pred)) / n
    rmse = math.sqrt(sum((a - b) ** 2 for a, b in zip(y_true, y_pred)) / n)
    return {"mae": round(mae, 4), "rmse": round(rmse, 4)}


def evaluate_against_baseline(
    eval_records: List[Dict[str, Any]],
    model_scores: List[float],
    promotion_threshold: float = 0.01,
    reg_true: Optional[List[float]] = None,
    reg_pred: Optional[List[float]] = None,
) -> Dict[str, Any]:
    if not eval_records:
        return {
            "sampleCount": 0,
            "positiveCount": 0,
            "negativeCount": 0,
            "insufficient_eval_data": True,
        }

    y_true = [int(r["label"]) for r in eval_records]
    pos_count = sum(y_true)
    neg_count = len(y_true) - pos_count
    baseline_scores = [float(r.get("deterministicScore", 0.5)) for r in eval_records]

    model_auc = compute_roc_auc(y_true, model_scores)
    base_auc = compute_roc_auc(y_true, baseline_scores)
    cls = compute_classification_metrics(y_true, model_scores)
    rank_model = compute_ranking_metrics(eval_records, model_scores)
    rank_base = compute_ranking_metrics(eval_records, baseline_scores)
    reg = compute_regression_metrics(reg_true or [], reg_pred or [])

    if model_auc is not None and base_auc is not None:
        metric_name = "ROC-AUC"
        model_metric = model_auc
        base_metric = base_auc
        delta = round(model_auc - base_auc, 4)
        meets_threshold = delta >= promotion_threshold
    elif rank_model["ndcg_at_5"] is not None and rank_base["ndcg_at_5"] is not None:
        metric_name = "NDCG@5"
        model_metric = rank_model["ndcg_at_5"]
        base_metric = rank_base["ndcg_at_5"]
        delta = round(float(model_metric) - float(base_metric), 4)
        meets_threshold = delta >= 0.005
    else:
        metric_name = "ROC-AUC"
        model_metric = model_auc
        base_metric = base_auc
        delta = None
        meets_threshold = False

    return {
        "sampleCount": len(eval_records),
        "positiveCount": pos_count,
        "negativeCount": neg_count,
        "rocAuc": model_auc,
        "f1Score": cls["f1_score"],
        "precision": cls["precision"],
        "recall": cls["recall"],
        "precisionAt3": rank_model["precision_at_3"],
        "recallAt3": rank_model["recall_at_3"],
        "ndcgAt5": rank_model["ndcg_at_5"],
        "brierScore": cls["brier_score"],
        "calibrationError": cls["calibration_error"],
        "mae": reg["mae"],
        "rmse": reg["rmse"],
        "baselineComparison": {
            "baselineMetricName": metric_name,
            "baselineScore": base_metric,
            "modelScore": model_metric,
            "delta": delta,
            "promotionThreshold": promotion_threshold,
            "meetsPromotionThreshold": meets_threshold,
        },
    }
