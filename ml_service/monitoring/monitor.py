from __future__ import annotations

from collections import deque
from datetime import datetime, timezone
from typing import Deque, Dict, Optional


class MlRuntimeMonitor:
    def __init__(self, max_latencies: int = 500) -> None:
        self.total_requests = 0
        self.trained_inferences = 0
        self.untrained_baseline_responses = 0
        self.errors = 0
        self.latencies_ms: Deque[float] = deque(maxlen=max_latencies)
        self.last_inference_at: Optional[str] = None
        self.feedback_events_received = 0

    def record_inference(self, used_trained_weights: bool, latency_ms: float) -> None:
        self.total_requests += 1
        if used_trained_weights:
            self.trained_inferences += 1
        else:
            self.untrained_baseline_responses += 1
        self.latencies_ms.append(round(max(0.0, latency_ms), 2))
        self.last_inference_at = datetime.now(timezone.utc).isoformat()

    def record_error(self) -> None:
        self.errors += 1

    def record_feedback(self) -> None:
        self.feedback_events_received += 1

    def snapshot(self) -> Dict[str, object]:
        lats = sorted(self.latencies_ms)
        mean_ms = round(sum(lats) / len(lats), 2) if lats else None
        p95_ms = lats[min(len(lats) - 1, int(len(lats) * 0.95))] if lats else None
        return {
            "total_requests": self.total_requests,
            "trained_inferences": self.trained_inferences,
            "untrained_baseline_responses": self.untrained_baseline_responses,
            "errors": self.errors,
            "mean_latency_ms": mean_ms,
            "p95_latency_ms": p95_ms,
            "last_inference_at": self.last_inference_at,
            "feedback_events_received": self.feedback_events_received,
        }
