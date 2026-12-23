from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml_service.config import FEATURE_SCHEMA_VERSION, SUPPORTED_MODULES
from ml_service.datasets.pipeline import build_clean_dataset
from ml_service.feature_engineering import MODULE_FEATURE_KEYS, extract_feature_vector
from ml_service.inference import MlInferenceEngine
from ml_service.model_loader import ModelRegistryLoader
from ml_service.monitoring.monitor import MlRuntimeMonitor
from ml_service.schemas import CandidateRecord, PredictRequest, RankRequest
from ml_service.training.trainer import train_module_model


def _make_sample_events(
    events_path: Path,
    module: str,
    group_count: int = 14,
    include_demo: int = 5,
    include_pending: int = 4,
    include_duplicates: int = 2,
) -> None:
    rows = []
    keys = MODULE_FEATURE_KEYS[module]
    for g in range(group_count):
        gid = f"rfq-{module}-{g:03d}"
        # Positive candidate in group
        pos_feats = {k: 0.85 for k in keys}
        pos_feats["historical_dispute_rate"] = 0.0
        rows.append(
            {
                "eventId": f"ev-pos-{g}",
                "module": module,
                "eventCategory": "quotation",
                "eventType": "quote_accepted",
                "groupId": gid,
                "supplierId": f"sup-good-{g % 3}",
                "features": pos_feats,
                "outcomeStatus": "positive",
                "numericOutcome": 3.5 if module in ("loadmesh", "surplusx") else None,
                "isDemo": False,
                "createdAt": f"2026-10-{(g % 28) + 1:02d}T10:00:00Z",
            }
        )
        # Negative candidate in group
        neg_feats = {k: 0.2 for k in keys}
        neg_feats["historical_dispute_rate"] = 0.4
        rows.append(
            {
                "eventId": f"ev-neg-{g}",
                "module": module,
                "eventCategory": "quotation",
                "eventType": "quote_rejected",
                "groupId": gid,
                "supplierId": f"sup-bad-{g % 3}",
                "features": neg_feats,
                "outcomeStatus": "negative",
                "numericOutcome": 12.0 if module in ("loadmesh", "surplusx") else None,
                "isDemo": False,
                "createdAt": f"2026-10-{(g % 28) + 1:02d}T10:05:00Z",
            }
        )

    for d in range(include_demo):
        rows.append(
            {
                "eventId": f"ev-demo-{d}",
                "module": module,
                "eventCategory": "quotation",
                "eventType": "quote_accepted",
                "groupId": f"demo-rfq-{d}",
                "supplierId": "sup-demo-01",
                "features": {k: 0.99 for k in keys},
                "outcomeStatus": "positive",
                "isDemo": True,
                "createdAt": "2026-10-29T10:00:00Z",
            }
        )

    for p in range(include_pending):
        rows.append(
            {
                "eventId": f"ev-pend-{p}",
                "module": module,
                "eventCategory": "search",
                "eventType": "unified_search",
                "groupId": f"srch-{p}",
                "supplierId": "sup-pend-01",
                "features": {k: 0.5 for k in keys},
                "outcomeStatus": "pending_outcome",
                "isDemo": False,
                "createdAt": "2026-10-29T11:00:00Z",
            }
        )

    for dup in range(include_duplicates):
        rows.append(rows[0])

    events_path.parent.mkdir(parents=True, exist_ok=True)
    with events_path.open("w", encoding="utf-8") as fh:
        for r in rows:
            fh.write(json.dumps(r) + "\n")


class TestIndiqMlPipeline(unittest.TestCase):
    def test_empty_and_insufficient_datasets_refuse_to_train(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            events_path = root / "events.ndjson"
            models_dir = root / "models"
            registry_path = root / "registry.json"

            # 1. Empty file -> awaiting_real_training_data
            events_path.write_text("", encoding="utf-8")
            res_empty = train_module_model("partdna", events_path, models_dir, registry_path)
            self.assertFalse(res_empty["trained"])
            self.assertEqual(res_empty["status"], "awaiting_real_training_data")

            # 2. Only 4 groups (8 rows) -> insufficient_training_data
            _make_sample_events(events_path, "partdna", group_count=4, include_demo=15, include_pending=20)
            res_small = train_module_model("partdna", events_path, models_dir, registry_path)
            self.assertFalse(res_small["trained"])
            self.assertEqual(res_small["status"], "insufficient_training_data")
            # Demo and pending events must NOT be counted as training samples
            self.assertEqual(res_small["dataset"]["demoEventsExcluded"], 15)
            self.assertEqual(res_small["dataset"]["pendingOutcomesExcluded"], 20)
            self.assertEqual(res_small["dataset"]["labeledSamples"], 8)

    def test_group_split_no_leakage_and_deduplication(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            events_path = root / "events.ndjson"
            _make_sample_events(events_path, "capacityx", group_count=14, include_demo=6, include_pending=5, include_duplicates=3)
            ds = build_clean_dataset("capacityx", events_path=events_path, export_dir=root / "exports")
            self.assertTrue(ds.ready_for_training)
            self.assertEqual(ds.demo_events_excluded, 6)
            self.assertEqual(ds.pending_outcomes_excluded, 5)
            self.assertGreaterEqual(ds.duplicates_removed, 3)

            train_groups = {r["groupId"] for r in ds.train_records}
            eval_groups = {r["groupId"] for r in ds.eval_records}
            self.assertEqual(len(train_groups & eval_groups), 0)

    def test_train_verify_checksum_inference_eligibility_and_rollback(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            events_path = root / "events.ndjson"
            models_dir = root / "models"
            registry_path = root / "registry.json"

            _make_sample_events(events_path, "partdna", group_count=18)

            # Train v1 and promote
            t1 = train_module_model("partdna", events_path, models_dir, registry_path, auto_promote=False)
            self.assertTrue(t1["trained"])
            loader = ModelRegistryLoader(models_dir=models_dir, registry_path=registry_path)
            loader.promote_candidate("partdna", force=True)
            self.assertIn("partdna", loader.loaded_models)

            # Inference preserves deterministic hard eligibility constraints
            monitor = MlRuntimeMonitor()
            engine = MlInferenceEngine(loader=loader, monitor=monitor)
            req = RankRequest(
                module="partdna",
                query="6205-2RS bearing",
                feature_schema_version=FEATURE_SCHEMA_VERSION,
                candidates=[
                    CandidateRecord(
                        candidate_id="ineligible-high-feat",
                        eligible=False,
                        deterministic_score=10.0,
                        features={k: 0.99 for k in MODULE_FEATURE_KEYS["partdna"]},
                    ),
                    CandidateRecord(
                        candidate_id="eligible-good",
                        eligible=True,
                        deterministic_score=82.0,
                        features={k: 0.9 for k in MODULE_FEATURE_KEYS["partdna"]},
                    ),
                    CandidateRecord(
                        candidate_id="eligible-weak",
                        eligible=True,
                        deterministic_score=65.0,
                        features={k: 0.15 for k in MODULE_FEATURE_KEYS["partdna"]},
                    ),
                ],
            )
            ranked = engine.rank_candidates(req)
            self.assertEqual(ranked["backend"], "fastapi_ml")
            self.assertTrue(ranked["weights_loaded"])
            ids = [c["candidate_id"] for c in ranked["ranked_candidates"]]
            self.assertEqual(ids[0], "eligible-good")
            self.assertEqual(ids[-1], "ineligible-high-feat")
            self.assertIsNone(ranked["ranked_candidates"][-1]["ml_score"])

            # Tampered artifact checksum must fail verification & refuse loading
            art_path = Path(t1["artifact_path"])
            art_path.write_text(art_path.read_text(encoding="utf-8") + "\n", encoding="utf-8")
            ok, err = loader.load_module("partdna")
            self.assertFalse(ok)
            self.assertIn("Checksum mismatch", err or "")

            # Untrained module returns honest fastapi_baseline_untrained
            untrained_rank = engine.rank_candidates(
                RankRequest(
                    module="servicegraph",
                    query="hydraulic coil hot",
                    candidates=[CandidateRecord(candidate_id="ws-1", eligible=True, deterministic_score=70.0)],
                )
            )
            self.assertEqual(untrained_rank["backend"], "fastapi_baseline_untrained")
            self.assertFalse(untrained_rank["weights_loaded"])

            # Advisory notice on SERVICEGRAPH predict
            pred = engine.predict_task(PredictRequest(module="servicegraph", task="repair_category"))
            self.assertIn("ADVISORY ONLY", pred["advisory_disclaimer"] or "")

    def test_all_seven_modules_train_and_rollback(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            models_dir = root / "models"
            registry_path = root / "registry.json"

            for mod in SUPPORTED_MODULES:
                ev_path = root / f"{mod}.ndjson"
                _make_sample_events(ev_path, mod, group_count=16)
                res1 = train_module_model(mod, ev_path, models_dir, registry_path)
                self.assertTrue(res1["trained"], f"Failed training {mod}: {res1}")

                loader = ModelRegistryLoader(models_dir=models_dir, registry_path=registry_path)
                loader.promote_candidate(mod, force=True)
                v1 = loader.loaded_models[mod].model_version

                # Train v2 (with slight delay/different timestamp or explicit version bump check)
                import time
                time.sleep(1.05)
                res2 = train_module_model(mod, ev_path, models_dir, registry_path)
                self.assertTrue(res2["trained"])
                loader.promote_candidate(mod, force=True)
                v2 = loader.loaded_models[mod].model_version
                self.assertNotEqual(v1, v2)

                rb = loader.rollback_module(mod)
                self.assertEqual(rb["activeVersion"], v1)
                self.assertEqual(loader.loaded_models[mod].model_version, v1)

    def test_hardening_integrity_quarantine_and_non_overwrite(self) -> None:
        from ml_service.datasets.pipeline import compute_event_integrity_hash

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            events_path = root / "events.ndjson"
            _make_sample_events(events_path, "partdna", group_count=16)

            lines = events_path.read_text(encoding="utf-8").splitlines()
            extra_rows = []
            keys = MODULE_FEATURE_KEYS["partdna"]
            valid_feats = {k: 0.7 for k in keys}

            # 1) Tampered integrityHash row must be excluded
            tampered_ev = {
                "eventId": "ev-tampered-01",
                "schemaVersion": FEATURE_SCHEMA_VERSION,
                "recordKind": "verified_outcome",
                "eventCategory": "transaction",
                "eventType": "verified_order_outcome",
                "module": "partdna",
                "actorPseudoId": "actor_bad",
                "groupId": "rfq-tamper-01",
                "transactionKey": "partdna:order:ord-tamper-01:sup-1",
                "sourceEntityType": "order",
                "sourceEntityId": "ord-tamper-01",
                "supplierId": "sup-1",
                "features": valid_feats,
                "outcomeStatus": "positive",
                "verificationStatus": "verified",
                "trainingEligible": True,
                "isDemo": False,
                "createdAt": "2026-10-30T10:00:00Z",
                "integrityHash": "0" * 64,
            }
            extra_rows.append(json.dumps(tampered_ev))

            # 2) Valid signed row, then contradictory overwrite attempt (must NOT overwrite!)
            base_pos = {
                "eventId": "ev-signed-01",
                "schemaVersion": FEATURE_SCHEMA_VERSION,
                "recordKind": "verified_outcome",
                "eventCategory": "transaction",
                "eventType": "verified_order_outcome",
                "module": "partdna",
                "actorPseudoId": "actor_real",
                "groupId": "rfq-signed-01",
                "transactionKey": "partdna:order:ord-signed-01:sup-1",
                "sourceEntityType": "order",
                "sourceEntityId": "ord-signed-01",
                "supplierId": "sup-1",
                "features": valid_feats,
                "outcomeStatus": "positive",
                "verificationStatus": "verified",
                "trainingEligible": True,
                "isDemo": False,
                "createdAt": "2026-10-30T10:01:00Z",
            }
            base_pos["integrityHash"] = compute_event_integrity_hash(base_pos)
            extra_rows.append(json.dumps(base_pos))

            contradict = dict(base_pos)
            contradict["eventId"] = "ev-signed-contradict-02"
            contradict["outcomeStatus"] = "negative"
            contradict["createdAt"] = "2026-10-30T10:02:00Z"
            contradict["integrityHash"] = compute_event_integrity_hash(contradict)
            extra_rows.append(json.dumps(contradict))

            # 3) Cancelled, disputed, and manual_verification_required rows must NEVER become negative labels
            for idx, (status, verif, kind) in enumerate([
                ("cancelled", "verified", "verified_outcome"),
                ("disputed", "disputed", "outcome_dispute"),
                ("negative", "manual_verification_required", "verified_outcome"),
            ]):
                row = {
                    "eventId": f"ev-excl-{idx}",
                    "schemaVersion": FEATURE_SCHEMA_VERSION,
                    "recordKind": kind,
                    "eventCategory": "transaction",
                    "eventType": "verified_order_outcome",
                    "module": "partdna",
                    "actorPseudoId": "actor_real",
                    "groupId": f"rfq-excl-{idx}",
                    "transactionKey": f"partdna:order:ord-excl-{idx}:sup-1",
                    "supplierId": "sup-1",
                    "features": valid_feats,
                    "outcomeStatus": status,
                    "verificationStatus": verif,
                    "trainingEligible": False,
                    "isDemo": False,
                    "createdAt": f"2026-10-30T10:1{idx}:00Z",
                }
                row["integrityHash"] = compute_event_integrity_hash(row)
                extra_rows.append(json.dumps(row))

            # 4) Incomplete feature dict must be skipped cleanly
            incomplete_feats = {
                "eventId": "ev-incomplete-feats",
                "schemaVersion": FEATURE_SCHEMA_VERSION,
                "recordKind": "verified_outcome",
                "eventCategory": "transaction",
                "eventType": "verified_order_outcome",
                "module": "partdna",
                "actorPseudoId": "actor_real",
                "groupId": "rfq-badfeats-01",
                "transactionKey": "partdna:order:ord-badfeats-01:sup-1",
                "supplierId": "sup-1",
                "features": {"deterministic_score_norm": 0.9},
                "outcomeStatus": "positive",
                "verificationStatus": "verified",
                "trainingEligible": True,
                "isDemo": False,
                "createdAt": "2026-10-30T10:20:00Z",
            }
            extra_rows.append(json.dumps(incomplete_feats))

            events_path.write_text("\n".join(lines + extra_rows) + "\n", encoding="utf-8")
            ds1 = build_clean_dataset("partdna", events_path=events_path, export_dir=root / "exports")
            ds2 = build_clean_dataset("partdna", events_path=events_path, export_dir=root / "exports")

            self.assertEqual(ds1.dataset_version, ds2.dataset_version)
            self.assertEqual(ds1.dataset_checksum, ds2.dataset_checksum)
            self.assertEqual(ds1.tampered_excluded, 1)
            self.assertEqual(ds1.cancelled_excluded, 1)
            self.assertEqual(ds1.disputed_excluded, 1)
            self.assertEqual(ds1.manual_verification_excluded, 1)

            all_recs = ds1.train_records + ds1.eval_records
            ids = {r["eventId"]: r for r in all_recs}
            self.assertNotIn("ev-tampered-01", ids)
            self.assertNotIn("ev-incomplete-feats", ids)
            self.assertNotIn("ev-signed-contradict-02", ids)
            self.assertIn("ev-signed-01", ids)
            self.assertEqual(ids["ev-signed-01"]["label"], 1)

            train_groups = {r["groupId"] for r in ds1.train_records}
            eval_groups = {r["groupId"] for r in ds1.eval_records}
            self.assertEqual(len(train_groups & eval_groups), 0)

    def test_fastapi_feedback_side_door_disabled_and_prod_secret_enforced(self) -> None:
        import os
        try:
            from fastapi import HTTPException  # type: ignore
            from ml_service.main import _check_internal_auth, feedback
            from ml_service.schemas import FeedbackRequest
        except ImportError:
            self.skipTest("FastAPI not installed in minimal Python env")
            return

        req = FeedbackRequest(
            module="partdna",
            group_id="rfq-1",
            supplier_id="sup-1",
            outcome_status="positive",
        )
        with self.assertRaises(HTTPException) as ctx_fb:
            feedback(req, x_ml_secret=None)
        self.assertEqual(ctx_fb.exception.status_code, 403)

        prev_env = os.environ.get("INDIQ_ENV")
        prev_sec = os.environ.get("INDIQ_ML_INTERNAL_SECRET")
        try:
            os.environ["INDIQ_ENV"] = "production"
            os.environ.pop("INDIQ_ML_INTERNAL_SECRET", None)
            with self.assertRaises(HTTPException) as ctx_auth:
                _check_internal_auth(None)
            self.assertEqual(ctx_auth.exception.status_code, 503)

            os.environ["INDIQ_ML_INTERNAL_SECRET"] = "super-strong-prod-secret-123456"
            with self.assertRaises(HTTPException) as ctx_bad:
                _check_internal_auth("wrong-secret")
            self.assertEqual(ctx_bad.exception.status_code, 401)
            _check_internal_auth("super-strong-prod-secret-123456")
        finally:
            if prev_env is None:
                os.environ.pop("INDIQ_ENV", None)
            else:
                os.environ["INDIQ_ENV"] = prev_env
            if prev_sec is not None:
                os.environ["INDIQ_ML_INTERNAL_SECRET"] = prev_sec


if __name__ == "__main__":
    unittest.main()
