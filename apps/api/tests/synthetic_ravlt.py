"""Synthetic normative fixture for RAVLT tests.

Contains only invented tables used to exercise the loader and scoring logic.
It must never include values extracted from licensed test materials.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from app.modules.assessments.constants import RAVLT_CHART_LABELS, RAVLT_INDICATOR_ORDER

SYNTHETIC_NORM_VERSION = "ravlt-synthetic-test-v1"
SYNTHETIC_NORM_SOURCE = "Synthetic test fixture"

AGE_BANDS: tuple[tuple[str, str, int, int | None], ...] = (
    ("06-08", "6 a 8 anos", 6, 8),
    ("09-11", "9 a 11 anos", 9, 11),
    ("12-14", "12 a 14 anos", 12, 14),
    ("15-17", "15 a 17 anos", 15, 17),
    ("18-20", "18 a 20 anos", 18, 20),
    ("21-30", "21 a 30 anos", 21, 30),
    ("31-40", "31 a 40 anos", 31, 40),
    ("41-50", "41 a 50 anos", 41, 50),
    ("51-60", "51 a 60 anos", 51, 60),
    ("61-70", "61 a 70 anos", 61, 70),
    ("71-79", "71 a 79 anos", 71, 79),
    ("80+", "80 anos ou mais", 80, None),
)


def _rows(indicator: str) -> list[list[object]]:
    if indicator == "r":
        return [
            [-50.0, "5"],
            [0.0, "25"],
            [10.0, "50"],
            [12.0, "rótulo-sintético"],
            [15.0, "95"],
            [20.0, ">95"],
        ]
    if indicator == "b1":
        return [[0.0, "5"], [6.0, "   "], [10.0, "50"], [20.0, "95"]]
    if indicator == "alt":
        return [[0.0, "5"], [10.0, "50"], [15.0, "75"], [20.0, ">95"]]
    if indicator == "a1":
        return [
            [0.0, "5"],
            [5.0, "25"],
            [10.0, 50],
            [15.0, "75"],
            [20.0, ">95"],
            [None, None],
        ]
    return [[0.0, "5"], [5.0, "25"], [10.0, "50"], [15.0, "75"], [20.0, ">95"]]


def _chart(*, include_none: bool) -> dict[str, object]:
    expected: list[float | None] = [float(index + 1) for index in range(len(RAVLT_CHART_LABELS))]
    minimum = [float(index) for index in range(len(RAVLT_CHART_LABELS))]
    if include_none:
        expected[1] = None
    return {
        "labels": list(RAVLT_CHART_LABELS),
        "expected": expected,
        "minimum": minimum,
    }


def _build_age_bands() -> list[dict[str, object]]:
    bands: list[dict[str, object]] = []
    for code, label, min_age, max_age in AGE_BANDS:
        tables: dict[str, object] = {}
        for indicator in RAVLT_INDICATOR_ORDER:
            issues = ["Synthetic structural issue."] if code == "80+" and indicator == "a1" else []
            tables[indicator] = {
                "range": "A1:B6",
                "rows": _rows(indicator),
                "issues": issues,
            }
        bands.append(
            {
                "code": code,
                "label": label,
                "min_age": min_age,
                "max_age": max_age,
                "sheet": f"Synthetic {code}",
                "tables": tables,
                "chart": _chart(include_none=code == "06-08"),
            }
        )
    return bands


def build_synthetic_ravlt_payload() -> dict[str, Any]:
    """Return a complete, synthetic normative payload accepted by the loader."""

    payload: dict[str, Any] = {
        "schema_version": 1,
        "norm_version": SYNTHETIC_NORM_VERSION,
        "source": SYNTHETIC_NORM_SOURCE,
        "source_sha256": "0" * 64,
        "source_modified": "2026-12-17",
        "indicator_order": list(RAVLT_INDICATOR_ORDER),
        "age_bands": _build_age_bands(),
        "notes": ["Fixture sintética para testes; não contém dados normativos licenciados."],
    }
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    payload["checksum"] = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    return payload


def write_synthetic_ravlt_norms(path: Path) -> Path:
    """Write the synthetic normative payload to ``path`` and return it."""

    payload = build_synthetic_ravlt_payload()
    path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    return path
