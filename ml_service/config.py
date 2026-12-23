from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Dict

ML_SERVICE_DIR = Path(__file__).resolve().parent
REPO_ROOT = ML_SERVICE_DIR.parent

DATA_DIR = Path(os.getenv("INDIQ_DATA_DIR", str(REPO_ROOT / "data"))).resolve()
MODELS_DIR = Path(os.getenv("INDIQ_ML_MODELS_DIR", str(ML_SERVICE_DIR / "models"))).resolve()
DATASETS_EXPORT_DIR = Path(os.getenv("INDIQ_ML_DATASETS_DIR", str(ML_SERVICE_DIR / "datasets" / "exports"))).resolve()
REGISTRY_PATH = DATA_DIR / "ml-registry.json"
EVENTS_NDJSON_PATH = DATA_DIR / "ml-events.ndjson"

FEATURE_SCHEMA_VERSION = "indiq-features-v1"
SUPPORTED_MODULES = (
    "partdna",
    "capacityx",
    "surplusx",
    "jobbridge",
    "servicegraph",
    "loadmesh",
    "trustmesh",
)

PROMOTION_MIN_AUC_GAIN = float(os.getenv("INDIQ_ML_MIN_AUC_GAIN", "0.01"))
PROMOTION_MIN_NDCG_GAIN = float(os.getenv("INDIQ_ML_MIN_NDCG_GAIN", "0.005"))


@dataclass(frozen=True)
class ModuleTrainingConfig:
    module: str
    min_samples: int
    min_positives: int
    min_negatives: int
    min_groups: int
    task_type: str  # "ranking_binary" | "regression_plus_ranking"


MODULE_CONFIGS: Dict[str, ModuleTrainingConfig] = {
    "partdna": ModuleTrainingConfig("partdna", min_samples=30, min_positives=8, min_negatives=8, min_groups=10, task_type="ranking_binary"),
    "capacityx": ModuleTrainingConfig("capacityx", min_samples=25, min_positives=6, min_negatives=6, min_groups=8, task_type="ranking_binary"),
    "surplusx": ModuleTrainingConfig("surplusx", min_samples=25, min_positives=6, min_negatives=6, min_groups=8, task_type="regression_plus_ranking"),
    "jobbridge": ModuleTrainingConfig("jobbridge", min_samples=25, min_positives=6, min_negatives=6, min_groups=8, task_type="ranking_binary"),
    "servicegraph": ModuleTrainingConfig("servicegraph", min_samples=25, min_positives=6, min_negatives=6, min_groups=8, task_type="ranking_binary"),
    "loadmesh": ModuleTrainingConfig("loadmesh", min_samples=25, min_positives=6, min_negatives=6, min_groups=8, task_type="regression_plus_ranking"),
    "trustmesh": ModuleTrainingConfig("trustmesh", min_samples=30, min_positives=8, min_negatives=8, min_groups=10, task_type="ranking_binary"),
}
