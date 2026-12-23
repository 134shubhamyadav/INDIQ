from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

# Ensure repo root is importable when invoked as `python3 ml_service/scripts/run_pipeline.py`
REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml_service.config import EVENTS_NDJSON_PATH, MODELS_DIR, REGISTRY_PATH, SUPPORTED_MODULES
from ml_service.datasets.pipeline import build_clean_dataset
from ml_service.model_loader import ModelRegistryLoader
from ml_service.training.trainer import train_module_model


def main() -> int:
    parser = argparse.ArgumentParser(description="INDIQ ML Dataset, Training, Promotion & Rollback CLI")
    parser.add_argument(
        "command",
        choices=["validate", "train", "promote", "rollback"],
        help="Pipeline action to execute.",
    )
    parser.add_argument("--module", default="all", help="Module ID or 'all'.")
    parser.add_argument("--auto-promote", action="store_true", help="Promote automatically if baseline gain gate passes.")
    parser.add_argument("--force", action="store_true", help="Force promotion for admin override.")
    args = parser.parse_args()

    modules = list(SUPPORTED_MODULES) if args.module == "all" else [args.module]
    for mod in modules:
        if mod not in SUPPORTED_MODULES:
            print(json.dumps({"error": f"Unknown module '{mod}'"}))
            return 2

    loader = ModelRegistryLoader(models_dir=MODELS_DIR, registry_path=REGISTRY_PATH)
    results = []

    for mod in modules:
        if args.command == "validate":
            ds = build_clean_dataset(module=mod, events_path=EVENTS_NDJSON_PATH)
            results.append(
                {
                    "module": mod,
                    "status": ds.status,
                    "ready_for_training": ds.ready_for_training,
                    "reason": ds.reason,
                    "total_production_events": ds.total_production_events,
                    "demo_events_excluded": ds.demo_events_excluded,
                    "positive_count": ds.positive_count,
                    "negative_count": ds.negative_count,
                    "pending_outcomes_excluded": ds.pending_outcomes_excluded,
                    "cancelled_excluded": ds.cancelled_excluded,
                    "disputed_excluded": ds.disputed_excluded,
                    "manual_verification_excluded": ds.manual_verification_excluded,
                    "tampered_excluded": ds.tampered_excluded,
                    "unique_groups": ds.unique_groups,
                }
            )
        elif args.command == "train":
            res = train_module_model(
                module=mod,
                events_path=EVENTS_NDJSON_PATH,
                models_dir=MODELS_DIR,
                registry_path=REGISTRY_PATH,
                auto_promote=args.auto_promote,
            )
            results.append(res)
        elif args.command == "promote":
            try:
                res = loader.promote_candidate(module=mod, force=args.force)
                results.append(res)
            except Exception as exc:
                results.append({"promoted": False, "module": mod, "error": str(exc)})
        elif args.command == "rollback":
            try:
                res = loader.rollback_module(module=mod)
                results.append(res)
            except Exception as exc:
                results.append({"rolledBack": False, "module": mod, "error": str(exc)})

    print(json.dumps({"command": args.command, "results": results}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
