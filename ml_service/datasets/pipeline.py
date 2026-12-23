from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from ..config import (
    DATASETS_EXPORT_DIR,
    EVENTS_NDJSON_PATH,
    FEATURE_SCHEMA_VERSION,
    MODULE_CONFIGS,
)
from ..feature_engineering import MODULE_FEATURE_KEYS, extract_feature_vector

try:
    import pandas as pd  # type: ignore

    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False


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
    cancelled_excluded: int = 0
    disputed_excluded: int = 0
    manual_verification_excluded: int = 0
    tampered_excluded: int = 0


SUPERVISED_BINARY_OUTCOMES = {"positive", "negative"}
NON_TRAINING_STATUSES = {"cancelled", "disputed", "pending_outcome", "unknown"}


def _normalize_numeric_for_hash(val: Any) -> Any:
    if isinstance(val, bool) or val is None:
        return val
    if isinstance(val, float):
        if val.is_integer():
            return int(val)
        return val
    return val


def compute_event_integrity_hash(ev: Dict[str, Any]) -> str:
    canonical = {
        "eventId": ev.get("eventId"),
        "schemaVersion": ev.get("schemaVersion"),
        "recordKind": ev.get("recordKind") or "telemetry",
        "eventCategory": ev.get("eventCategory"),
        "eventType": ev.get("eventType"),
        "module": ev.get("module"),
        "actorPseudoId": ev.get("actorPseudoId"),
        "groupId": ev.get("groupId"),
        "transactionKey": ev.get("transactionKey") if ev.get("transactionKey") is not None else None,
        "sourceEntityType": ev.get("sourceEntityType") if ev.get("sourceEntityType") is not None else None,
        "sourceEntityId": ev.get("sourceEntityId") if ev.get("sourceEntityId") is not None else None,
        "supplierId": ev.get("supplierId") if ev.get("supplierId") is not None else None,
        "outcomeStatus": ev.get("outcomeStatus"),
        "verificationStatus": ev.get("verificationStatus") or "not_applicable",
        "trainingEligible": bool(ev.get("trainingEligible", False)),
        "supersedesEventId": ev.get("supersedesEventId") if ev.get("supersedesEventId") is not None else None,
        "resolvedByPseudoId": ev.get("resolvedByPseudoId") if ev.get("resolvedByPseudoId") is not None else None,
        "numericOutcome": _normalize_numeric_for_hash(ev.get("numericOutcome"))
        if ev.get("numericOutcome") is not None
        else None,
        "outcomeReason": ev.get("outcomeReason") if ev.get("outcomeReason") is not None else None,
        "isDemo": bool(ev.get("isDemo", False)),
        "prevEventHash": ev.get("prevEventHash") if ev.get("prevEventHash") is not None else None,
        "createdAt": ev.get("createdAt"),
    }
    raw = json.dumps(canonical, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def verify_event_integrity(ev: Dict[str, Any]) -> bool:
    stored = ev.get("integrityHash")
    if not stored:
        return True
    return str(stored) == compute_event_integrity_hash(ev)


def _derive_transaction_key(ev: Dict[str, Any], module: str) -> str:
    explicit = str(ev.get("transactionKey") or "").strip()
    if explicit:
        return explicit
    src_type = ev.get("sourceEntityType")
    src_id = ev.get("sourceEntityId")
    if src_type and src_id:
        return f"{module}:{src_type}:{src_id}:{ev.get('supplierId') or 'none'}"
    group_id = str(ev.get("groupId") or "").strip()
    return f"{group_id}:{ev.get('supplierId') or 'none'}:{ev.get('eventCategory') or 'cat'}"


def _has_valid_finite_features(module: str, features: Any) -> bool:
    if not isinstance(features, dict) or not features:
        return False
    required_keys = MODULE_FEATURE_KEYS.get(module, ())
    if not required_keys:
        return False
    for k in required_keys:
        if k not in features:
            return False
    for val in features.values():
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            return False
        if not math.isfinite(float(val)):
            return False
    return True


def load_eligible_events(
    events_path: Path = EVENTS_NDJSON_PATH,
    module: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], int, int, int]:
    """
    Loads strictly integrity-verified production events (`isDemo` must be False).
    Rejects demo events, malformed rows, duplicate eventIds, and tampered integrity hashes.
    Returns (eligible_events, demo_skipped, tampered_or_malformed_skipped, dup_ids_skipped).
    """
    if not events_path.exists():
        return [], 0, 0, 0

    eligible: List[Dict[str, Any]] = []
    seen_event_ids = set()
    demo_skipped = 0
    tampered_or_malformed = 0
    dup_ids_skipped = 0

    with events_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            raw = line.strip()
            if not raw:
                continue
            try:
                ev = json.loads(raw)
            except json.JSONDecodeError:
                tampered_or_malformed += 1
                continue
            if not isinstance(ev, dict):
                tampered_or_malformed += 1
                continue
            if ev.get("isDemo", False) is True:
                demo_skipped += 1
                continue
            if not verify_event_integrity(ev):
                tampered_or_malformed += 1
                continue
            event_id = str(ev.get("eventId") or "").strip()
            if event_id:
                if event_id in seen_event_ids:
                    dup_ids_skipped += 1
                    continue
                seen_event_ids.add(event_id)
            if module and ev.get("module") != module:
                continue
            eligible.append(ev)
    return eligible, demo_skipped, tampered_or_malformed, dup_ids_skipped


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
    raw_events, demo_excluded, tampered_rejected, dup_ids_skipped = load_eligible_events(
        events_path=events_path, module=module
    )

    pending_excluded = 0
    cancelled_excluded = 0
    disputed_excluded = 0
    manual_verification_excluded = 0
    duplicates_removed = dup_ids_skipped

    # Reconcile effective outcome per transactionKey without allowing duplicate/contradictory overwrites
    effective_by_tx: Dict[str, Dict[str, Any]] = {}

    for ev in sorted(raw_events, key=lambda x: str(x.get("createdAt", ""))):
        outcome = str(ev.get("outcomeStatus", "pending_outcome"))
        if outcome in ("pending_outcome", "unknown"):
            pending_excluded += 1
            continue

        group_id = str(ev.get("groupId") or "").strip()
        if not group_id:
            continue

        tx_key = _derive_transaction_key(ev, module)
        record_kind = str(
            ev.get("recordKind")
            or ("outcome_dispute" if outcome == "disputed" else "verified_outcome")
        )
        verif_status = str(ev.get("verificationStatus") or ("disputed" if outcome == "disputed" else "verified"))

        if record_kind == "outcome_dispute" or outcome == "disputed" or verif_status == "disputed":
            effective_by_tx[tx_key] = {**ev, "_resolved_state": "disputed"}
            continue

        if record_kind == "outcome_correction":
            effective_by_tx[tx_key] = {**ev, "_resolved_state": "corrected"}
            continue

        # Normal outcome record: NEVER silently overwrite an existing transaction outcome
        if tx_key in effective_by_tx:
            duplicates_removed += 1
            continue
        effective_by_tx[tx_key] = {**ev, "_resolved_state": "initial"}

    # Filter reconciled effective outcomes under strict training eligibility policy
    eligible_events: List[Dict[str, Any]] = []
    for ev in sorted(effective_by_tx.values(), key=lambda x: str(x.get("createdAt", ""))):
        outcome = str(ev.get("outcomeStatus", ""))
        verif_status = str(ev.get("verificationStatus") or "verified")

        if ev.get("_resolved_state") == "disputed" or outcome == "disputed" or verif_status == "disputed":
            disputed_excluded += 1
            continue
        if outcome == "cancelled":
            # Cancelled orders/RFQs are tracked separately and never become binary negative training labels
            cancelled_excluded += 1
            continue
        if verif_status in ("manual_verification_required", "rejected", "not_applicable"):
            manual_verification_excluded += 1
            continue
        if ev.get("trainingEligible") is False:
            manual_verification_excluded += 1
            continue
        if outcome not in SUPERVISED_BINARY_OUTCOMES:
            continue
        if not _has_valid_finite_features(module, ev.get("features")):
            continue
        eligible_events.append(ev)

    cleaned_rows: List[Dict[str, Any]] = []
    pos_count = 0
    neg_count = 0
    unique_groups_set = set()

    # Optional DataFrame normalization pass when Pandas is installed
    if PANDAS_AVAILABLE and eligible_events:
        df = pd.DataFrame(eligible_events)
        deduped_events = df.sort_values(by="createdAt", kind="mergesort", na_position="first").to_dict(orient="records")
    else:
        deduped_events = eligible_events

    for ev in deduped_events:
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
                "transactionKey": ev.get("transactionKey"),
                "sourceEntityType": ev.get("sourceEntityType"),
                "sourceEntityId": ev.get("sourceEntityId"),
                "module": module,
                "label": label,
                "verificationStatus": ev.get("verificationStatus") or "verified",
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
            reason="Zero verified training-eligible outcome records exist for this module (pending, cancelled, disputed, unverified, and demo records are excluded).",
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
            cancelled_excluded=cancelled_excluded,
            disputed_excluded=disputed_excluded,
            manual_verification_excluded=manual_verification_excluded,
            tampered_excluded=tampered_rejected,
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
                f"Insufficient verified production training data for {module}: "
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
            cancelled_excluded=cancelled_excluded,
            disputed_excluded=disputed_excluded,
            manual_verification_excluded=manual_verification_excluded,
            tampered_excluded=tampered_rejected,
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

    # Verify zero group leakage
    assert not (train_groups & eval_groups), "Data leakage detected between train and eval groups"

    content_bytes = json.dumps(
        {
            "feature_schema_version": FEATURE_SCHEMA_VERSION,
            "module": module,
            "train_count": len(train_records),
            "eval_count": len(eval_records),
            "records": cleaned_rows,
        },
        sort_keys=True,
    ).encode("utf-8")
    content_digest = hashlib.sha256(content_bytes).hexdigest()
    dataset_version = f"ds-{module}-{total_labeled}-{content_digest[:10]}"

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
        reason="Dataset validated with integrity verification, label quarantine, strict group split, and zero demo leakage.",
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
        cancelled_excluded=cancelled_excluded,
        disputed_excluded=disputed_excluded,
        manual_verification_excluded=manual_verification_excluded,
        tampered_excluded=tampered_rejected,
    )
