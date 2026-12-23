from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

from .config import FEATURE_SCHEMA_VERSION, MODELS_DIR, REGISTRY_PATH, SUPPORTED_MODULES
from .feature_engineering import MODULE_FEATURE_KEYS, validate_feature_schema


@dataclass
class LoadedModuleModel:
    module: str
    model_name: str
    model_version: str
    artifact_checksum: str
    feature_schema_version: str
    feature_keys: list[str]
    scaler_means: list[float]
    scaler_stds: list[float]
    weights: list[float]
    intercept: float
    regression_head: Optional[Dict[str, Any]]
    loaded_at: str

    def predict_score(self, feature_vec: list[float]) -> float:
        z = sum(
            w * ((x - m) / (s if abs(s) > 1e-6 else 1.0))
            for x, m, s, w in zip(feature_vec, self.scaler_means, self.scaler_stds, self.weights)
        ) + self.intercept
        if z >= 30.0:
            return 1.0 - 1e-12
        if z <= -30.0:
            return 1e-12
        return float(1.0 / (1.0 + math.exp(-z)))

    def predict_regression(self, feature_vec: list[float]) -> Optional[float]:
        if not self.regression_head:
            return None
        rw = self.regression_head.get("weights") or []
        rb = float(self.regression_head.get("intercept") or 0.0)
        if len(rw) != len(feature_vec):
            return None
        val = sum(
            w * ((x - m) / (s if abs(s) > 1e-6 else 1.0))
            for x, m, s, w in zip(feature_vec, self.scaler_means, self.scaler_stds, rw)
        ) + rb
        return round(float(val), 4)


class ModelRegistryLoader:
    """
    Loads module models only when ALL 5 verification gates succeed:
    1. Artifact exists inside confined models directory.
    2. SHA-256 checksum matches registered checksum.
    3. Feature schema matches indiq-features-v1 and module key vector length.
    4. Payload deserializes cleanly.
    5. Smoke test inference produces finite bounded probabilities in [0, 1].
    """

    def __init__(
        self,
        models_dir: Path = MODELS_DIR,
        registry_path: Path = REGISTRY_PATH,
    ) -> None:
        self.models_dir = models_dir.resolve()
        self.registry_path = registry_path
        self.loaded_models: Dict[str, LoadedModuleModel] = {}
        self.load_errors: Dict[str, str] = {}
        self.last_reload_at: Optional[str] = None

    def _safe_artifact_path(self, module: str, version: str) -> Path:
        if module not in SUPPORTED_MODULES:
            raise ValueError(f"Invalid module name: {module}")
        if "/" in version or "\\" in version or ".." in version:
            raise ValueError(f"Unsafe version string: {version}")
        candidate = (self.models_dir / module / version / "model.json").resolve()
        base_str = str(self.models_dir)
        if not str(candidate).startswith(base_str + "/") and not str(candidate).startswith(base_str + "\\"):
            raise ValueError("Resolved model artifact path escapes models directory")
        return candidate

    def read_registry(self) -> Dict[str, Any]:
        if not self.registry_path.exists():
            return {"schemaVersion": FEATURE_SCHEMA_VERSION, "modules": {}}
        try:
            return json.loads(self.registry_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return {"schemaVersion": FEATURE_SCHEMA_VERSION, "modules": {}}

    def _write_registry(self, data: Dict[str, Any]) -> None:
        self.registry_path.parent.mkdir(parents=True, exist_ok=True)
        data["updatedAt"] = datetime.now(timezone.utc).isoformat()
        tmp = self.registry_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
        tmp.replace(self.registry_path)

    def load_module(self, module: str) -> Tuple[bool, Optional[str]]:
        registry = self.read_registry()
        entry = registry.get("modules", {}).get(module)
        if not entry:
            self.loaded_models.pop(module, None)
            return False, "awaiting_real_training_data"

        version = entry.get("modelVersion")
        expected_checksum = entry.get("artifactChecksum")
        status = entry.get("status", "awaiting_real_training_data")
        if status == "disabled":
            self.loaded_models.pop(module, None)
            return False, "disabled"
        if not version or not expected_checksum:
            self.loaded_models.pop(module, None)
            return False, "awaiting_real_training_data"

        try:
            artifact_path = self._safe_artifact_path(module, version)
            if not artifact_path.exists():
                raise FileNotFoundError(f"Artifact missing for {module}@{version}")

            raw_bytes = artifact_path.read_bytes()
            actual_checksum = hashlib.sha256(raw_bytes).hexdigest()
            if actual_checksum != expected_checksum:
                raise ValueError(f"Checksum mismatch for {module}@{version}")

            payload = json.loads(raw_bytes.decode("utf-8"))
            schema_v = str(payload.get("feature_schema_version", ""))
            if not validate_feature_schema(schema_v):
                raise ValueError(f"Incompatible feature schema '{schema_v}', expected '{FEATURE_SCHEMA_VERSION}'")

            expected_keys = MODULE_FEATURE_KEYS[module]
            if payload.get("feature_keys") != expected_keys:
                raise ValueError(f"Feature keys mismatch for {module}")

            weights = [float(w) for w in payload["weights"]]
            means = [float(m) for m in payload["scaler_means"]]
            stds = [float(s) for s in payload["scaler_stds"]]
            intercept = float(payload["intercept"])

            if not (len(weights) == len(means) == len(stds) == len(expected_keys)):
                raise ValueError("Model parameter vector length mismatch")

            model = LoadedModuleModel(
                module=module,
                model_name=str(payload["model_name"]),
                model_version=str(payload["model_version"]),
                artifact_checksum=actual_checksum,
                feature_schema_version=schema_v,
                feature_keys=expected_keys,
                scaler_means=means,
                scaler_stds=stds,
                weights=weights,
                intercept=intercept,
                regression_head=payload.get("regression_head"),
                loaded_at=datetime.now(timezone.utc).isoformat(),
            )

            # Gate 5: Mandatory smoke inference check
            smoke_score = model.predict_score([0.5] * len(expected_keys))
            if not (0.0 <= smoke_score <= 1.0) or math.isnan(smoke_score):
                raise ValueError(f"Smoke inference failed sanity check: {smoke_score}")

            self.loaded_models[module] = model
            self.load_errors.pop(module, None)
            self.last_reload_at = model.loaded_at
            return True, None
        except Exception as exc:
            self.loaded_models.pop(module, None)
            err_msg = str(exc)
            self.load_errors[module] = err_msg
            return False, err_msg

    def reload_all(self) -> Dict[str, Any]:
        loaded: list[str] = []
        errors: Dict[str, str] = {}
        for mod in SUPPORTED_MODULES:
            ok, err = self.load_module(mod)
            if ok:
                loaded.append(mod)
            elif err and err not in ("awaiting_real_training_data", "disabled"):
                errors[mod] = err
        return {"loaded": loaded, "errors": errors}

    def promote_candidate(self, module: str, force: bool = False) -> Dict[str, Any]:
        registry = self.read_registry()
        entry = registry.get("modules", {}).get(module)
        if not entry or not entry.get("candidateVersion"):
            raise ValueError(f"No trained candidate version available to promote for {module}.")
        if not force and not entry.get("promotionEligible", False):
            raise ValueError(f"Candidate {entry.get('candidateVersion')} did not beat the deterministic baseline threshold.")

        current_active = entry.get("modelVersion")
        cand_ver = entry["candidateVersion"]
        cand_sum = entry["candidateChecksum"]
        if current_active and current_active != cand_ver:
            entry["previousVersion"] = current_active
        entry["modelVersion"] = cand_ver
        entry["artifactChecksum"] = cand_sum
        entry["status"] = "ready"
        entry["modelWeightsLoaded"] = True
        registry.setdefault("modules", {})[module] = entry
        self._write_registry(registry)

        ok, err = self.load_module(module)
        if not ok:
            entry["status"] = "model_load_failed"
            entry["modelWeightsLoaded"] = False
            entry["lastError"] = err
            registry["modules"][module] = entry
            self._write_registry(registry)
            raise ValueError(f"Promoted artifact failed load verification: {err}")

        return {"promoted": True, "module": module, "activeVersion": cand_ver, "previousVersion": entry.get("previousVersion")}

    def rollback_module(self, module: str) -> Dict[str, Any]:
        registry = self.read_registry()
        entry = registry.get("modules", {}).get(module)
        if not entry or not entry.get("previousVersion"):
            raise ValueError(f"No previous version exists for rollback on {module}.")

        target_ver = str(entry["previousVersion"])
        artifact_path = self._safe_artifact_path(module, target_ver)
        if not artifact_path.exists():
            raise FileNotFoundError(f"Previous artifact {target_ver} no longer exists on disk.")

        checksum = hashlib.sha256(artifact_path.read_bytes()).hexdigest()
        old_active = entry.get("modelVersion")
        entry["modelVersion"] = target_ver
        entry["previousVersion"] = old_active
        entry["artifactChecksum"] = checksum
        entry["status"] = "ready"
        entry["notes"] = f"Rolled back from {old_active} to {target_ver}."
        registry["modules"][module] = entry
        self._write_registry(registry)

        ok, err = self.load_module(module)
        if not ok:
            raise ValueError(f"Rollback artifact {target_ver} failed load verification: {err}")

        return {"rolledBack": True, "module": module, "activeVersion": target_ver, "rolledBackFrom": old_active}
