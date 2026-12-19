"""Thread-safe in-process storage of the most recent aggregate analysis."""

from __future__ import annotations

from threading import RLock

from incidents_analysis import AnalysisResult


class LatestAnalysisStore:
    """Keep only one aggregate result in memory, never uploaded source rows."""

    def __init__(self) -> None:
        self._lock = RLock()
        self._result: AnalysisResult | None = None

    def get(self) -> AnalysisResult | None:
        with self._lock:
            return self._result

    def set(self, result: AnalysisResult) -> None:
        with self._lock:
            self._result = result

    def clear(self) -> None:
        with self._lock:
            self._result = None


latest_analysis = LatestAnalysisStore()
