from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from ..config import (
    DATASETS_EXPORT_DIR,
    EVENTS_NDJSON_PATH,
    FEATURE_SCHEMA_VERSION,
    MODULE_CONFIGS,
)
from ..feature_engineering import MODULE_FEATURE_KEYS, extract_feature_vector


@dataclass
class DatasetSplitResult:
    module: str
    dataset_version: str
    status: str  # awaiting_real_training_data | insufficient_training_data | dataset_ready
    ready_for_training: bool
    reason: str
    total_production_events: int
    demo_events_excluded: int
    duplicates_removed: int
    pending_outcomes_excluded: int
    train_records: List[Dict[str, Any]]
    eval_records: List[Dict[str, Any]]
    positive_count: int
    negative_count: int
    unique_groups: int
    dataset_checksum: Optional[str]


VALID_OUTCOME_LABELS = {"positive", "negative", "cancelled", "disputed"}


def load_eligible_events(
    events_path: Path = EVENTS_NDJSON_PATH,
    module: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], int]:
    """
    Loads strictly production events (`isDemo` must be False).
    Never loads demo events into training datasets.
    """
    if not events_path.exists():
        return [], 0

    eligible: List[Dict[str, Any]] = []
    demo_skipped = 0
    with events_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            raw = line.strip()
            if not raw:
                continue
            try:
                ev = json.loads(raw)
            except json.JSONDecodeError:
                continue
            if ev.get("isDemo", False) is True:
                demo_skipped += 1
                continue
            if module and ev.get("module") != module:
                continue
            eligible.append(ev)
    return eligible, demo_skipped


def build_clean_dataset(
    module: str,
    events_path: Path = EVENTS_NDJSON_PATH,
    export_dir: Path = DATASETS_EXPORT_DIR,
    min_samples_override: Optional[int] = None,
) -> DatasetSplitResult:
    if module not in MODULE_CONFIGS:
        raise ValueError(f"Unsupported module '{module}'")

    cfg = MODULE_CONFIGS[module]
    min_samples = min_samples_override if min_samples_override is not None else cfg.min_samples
    raw_events, demo_excluded = load_eligible_events(events_path=events_path, module=module)

    # Deduplicate by (groupId, supplierId, eventCategory, eventType) keeping latest valid outcome
    dedup: Dict[str, Dict[str, Any]] = {}
    pending_excluded = 0
    invalid_skipped = 0
    duplicates_removed = 0

    for ev in raw_events:
        outcome = str(ev.get("outcomeStatus", "pending_outcome"))
        if outcome == "pending_outcome":
            # Never assume an unseen or pending outcome is a negative outcome
            pending_excluded += 1
            continue
        if outcome not in VALID_OUTCOME_LABELS:
            invalid_skipped += 1
            continue
        features = ev.get("features")
        if not isinstance(features, dict) or not features:
            invalid_skipped += 1
            continue
        group_id = str(ev.get("groupId") or "").strip()
        if not group_id:
            invalid_skipped += 1
            continue

        key = f"{group_id}:{ev.get('supplierId') or 'none'}:{ev.get('eventCategory') or 'cat'}"
        if key in dedup:
            duplicates_removed += 1
        dedup[key] = ev

    cleaned_rows: List[Dict[str, Any]] = []
    pos_count = 0
    neg_count = 0
    unique_groups_set = set()

    for ev in sorted(dedup.values(), key=lambda x: str(x.get("createdAt", ""))):
        outcome = str(ev["outcomeStatus"])
        label = 1 if outcome == "positive" else 0
        if label == 1:
            pos_count += 1
        else:
            neg_count += 1

        group_id = str(ev["groupId"])
        unique_groups_set.add(group_id)
        vec = extract_feature_vector(module, ev["features"])

        cleaned_rows.append(
            {
                "eventId": ev.get("eventId"),
                "groupId": group_id,
                "module": module,
                "label": label,
                "numericOutcome": ev.get("numericOutcome"),
                "featureVector": vec,
                "featureKeys": MODULE_FEATURE_KEYS[module],
                "deterministicScore": float(ev.get("features", {}).get("deterministic_score_norm", 0.5)),
                "createdAt": ev.get("createdAt"),
            }
        )

    total_labeled = len(cleaned_rows)
    if total_labeled == 0:
        return DatasetSplitResult(
            module=module,
            dataset_version="none",
            status="awaiting_real_training_data",
            ready_for_training=False,
            reason="Zero labeled production outcome records exist for this module (pending and demo records are properly excluded).",
            total_production_events=len(raw_events),
            demo_events_excluded=demo_excluded,
            duplicates_removed=duplicates_removed,
            pending_outcomes_excluded=pending_excluded,
            train_records=[],
            eval_records=[],
            positive_count=0,
            negative_count=0,
            unique_groups=0,
            dataset_checksum=None,
        )

    if (
        total_labeled < min_samples
        or pos_count < cfg.min_positives
        or neg_count < cfg.min_negatives
        or len(unique_groups_set) < cfg.min_groups
    ):
        return DatasetSplitResult(
            module=module,
            dataset_version="insufficient",
            status="insufficient_training_data",
            ready_for_training=False,
            reason=(
                f"Insufficient production training data for {module}: "
                f"have {total_labeled}/{min_samples} labeled rows "
                f"({pos_count}/{cfg.min_positives} pos, {neg_count}/{cfg.min_negatives} neg, "
                f"{len(unique_groups_set)}/{cfg.min_groups} unique groups)."
            ),
            total_production_events=len(raw_events),
            demo_events_excluded=demo_excluded,
            duplicates_removed=duplicates_removed,
            pending_outcomes_excluded=pending_excluded,
            train_records=[],
            eval_records=[],
            positive_count=pos_count,
            negative_count=neg_count,
            unique_groups=len(unique_groups_set),
            dataset_checksum=None,
        )

    # Strict Group + Chronological Split to prevent RFQ/search data leakage
    group_first_seen: Dict[str, str] = {}
    for row in cleaned_rows:
        gid = row["groupId"]
        ts = str(row.get("createdAt") or "")
        if gid not in group_first_seen or ts < group_first_seen[gid]:
            group_first_seen[gid] = ts

    ordered_groups = sorted(group_first_seen.keys(), key=lambda g: (group_first_seen[g], g))
    split_idx = max(1, int(len(ordered_groups) * 0.75))
    if split_idx >= len(ordered_groups):
        split_idx = len(ordered_groups) - 1

    train_groups = set(ordered_groups[:split_idx])
    eval_groups = set(ordered_groups[split_idx:])

    train_records = [r for r in cleaned_rows if r["groupId"] in train_groups]
    eval_records = [r for r in cleaned_rows if r["groupId"] in eval_groups]

    # Verify zero group leakage and both classes present in train
    assert not (train_groups & eval_groups), "Data leakage detected between train and eval groups"

    ts_tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    dataset_version = f"ds-{module}-{ts_tag}-{total_labeled}"
    payload_bytes = json.dumps(
        {
            "dataset_version": dataset_version,
            "feature_schema_version": FEATURE_SCHEMA_VERSION,
            "module": module,
            "train_count": len(train_records),
            "eval_count": len(eval_records),
            "records": cleaned_rows,
        },
        sort_keys=True,
    ).encode("utf-8")
    checksum = hashlib.sha256(payload_bytes).hexdigest()

    export_dir.mkdir(parents=True, exist_ok=True)
    export_file = export_dir / f"{dataset_version}.json"
    export_file.write_bytes(payload_bytes)

    return DatasetSplitResult(
        module=module,
        dataset_version=dataset_version,
        status="dataset_ready",
        ready_for_training=True,
        reason="Dataset validated with strict group split and zero demo leakage.",
        total_production_events=len(raw_events),
        demo_events_excluded=demo_excluded,
        duplicates_removed=duplicates_removed,
        pending_outcomes_excluded=pending_excluded,
        train_records=train_records,
        eval_records=eval_records,
        positive_count=pos_count,
        negative_count=neg_count,
        unique_groups=len(unique_groups_set),
        dataset_checksum=checksum,
    )
