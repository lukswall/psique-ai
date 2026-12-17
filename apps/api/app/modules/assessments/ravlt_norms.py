from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.modules.assessments.constants import (
    RAVLT_CHART_LABELS,
    RAVLT_INDICATOR_ORDER,
    RAVLT_MIN_AGE_YEARS,
)

DATA_FILE = Path(__file__).resolve().parent / "data" / "ravlt_norms.json"
EXPECTED_SCHEMA_VERSION = 1


class RavltNormsError(RuntimeError):
    """Erro de integridade ou de leitura das tabelas normativas do RAVLT."""


@dataclass(frozen=True)
class RavltNormRow:
    min_score: float | None
    percentile: str | None


@dataclass(frozen=True)
class RavltNormTable:
    indicator: str
    range_ref: str
    rows: tuple[RavltNormRow, ...]
    min_score: float
    max_score: float
    issues: tuple[str, ...]

    def lookup_row(self, score: float) -> RavltNormRow | None:
        """Reproduz a busca aproximada do VLOOKUP/PROCV sobre a tabela original.

        A busca binária não corrige a ordenação da planilha e não interpola valores. Escores
        abaixo do primeiro limite ficam fora da cobertura (equivalente ao #N/A do Excel).
        Escores acima do maior limite retornam a última linha numérica da tabela, como o
        PROCV aproximado do Excel.
        """

        if score < self.min_score:
            return None
        if score > self.max_score:
            return next(
                (row for row in reversed(self.rows) if row.min_score is not None),
                None,
            )

        low = 0
        high = len(self.rows) - 1
        found: RavltNormRow | None = None
        while low <= high:
            middle = (low + high) // 2
            row = self.rows[middle]
            if row.min_score is not None and row.min_score <= score:
                found = row
                low = middle + 1
            else:
                high = middle - 1
        return found


@dataclass(frozen=True)
class RavltAgeBand:
    code: str
    label: str
    min_age: int
    max_age: int | None
    sheet: str
    tables: dict[str, RavltNormTable]
    chart_expected: tuple[float | None, ...]
    chart_minimum: tuple[float | None, ...]


@dataclass(frozen=True)
class RavltNorms:
    schema_version: int
    norm_version: str
    source: str
    source_sha256: str
    checksum: str
    notes: tuple[str, ...]
    age_bands: tuple[RavltAgeBand, ...]

    def band_for_age(self, age_years: int) -> RavltAgeBand | None:
        if age_years < RAVLT_MIN_AGE_YEARS:
            return None
        for band in self.age_bands:
            if band.max_age is None:
                if age_years >= band.min_age:
                    return band
            elif band.min_age <= age_years <= band.max_age:
                return band
        return None


def _as_dict(value: object, context: str) -> dict[str, object]:
    if not isinstance(value, dict) or not all(isinstance(key, str) for key in value):
        raise RavltNormsError(f"Estrutura inválida em {context}.")
    return {str(key): item for key, item in value.items()}


def _as_list(value: object, context: str) -> list[object]:
    if not isinstance(value, list):
        raise RavltNormsError(f"Lista esperada em {context}.")
    return value


def _as_str(value: object, context: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise RavltNormsError(f"Texto esperado em {context}.")
    return value


def _as_int(value: object, context: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise RavltNormsError(f"Inteiro esperado em {context}.")
    return value


def _as_number(value: object, context: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise RavltNormsError(f"Número esperado em {context}.")
    return float(value)


def _as_optional_number(value: object, context: str) -> float | None:
    if value is None:
        return None
    return _as_number(value, context)


def _parse_norm_row(value: object, context: str) -> RavltNormRow:
    pair = _as_list(value, context)
    if len(pair) != 2:
        raise RavltNormsError(f"Par escore/percentil esperado em {context}.")
    raw_score, raw_percentile = pair

    min_score = None if raw_score is None else _as_number(raw_score, f"{context}.escore")

    if raw_percentile is None:
        percentile = None
    elif isinstance(raw_percentile, bool):
        raise RavltNormsError(f"Percentil inválido em {context}.")
    elif isinstance(raw_percentile, str):
        stripped = raw_percentile.strip()
        percentile = stripped or None
    elif isinstance(raw_percentile, int | float):
        numeric = float(raw_percentile)
        percentile = str(int(numeric)) if numeric.is_integer() else str(numeric)
    else:
        raise RavltNormsError(f"Percentil inválido em {context}.")

    return RavltNormRow(min_score=min_score, percentile=percentile)


def _parse_table(value: object, indicator: str) -> RavltNormTable:
    data = _as_dict(value, f"tabela {indicator}")
    range_ref = _as_str(data.get("range"), f"tabela {indicator}.range")
    rows = tuple(
        _parse_norm_row(row, f"tabela {indicator}.rows[{index}]")
        for index, row in enumerate(_as_list(data.get("rows"), f"tabela {indicator}.rows"))
    )
    numeric_scores = [row.min_score for row in rows if row.min_score is not None]
    if not numeric_scores:
        raise RavltNormsError(f"Tabela sem escores numéricos: {indicator}.")

    raw_issues = _as_list(data.get("issues", []), f"tabela {indicator}.issues")
    issues = tuple(_as_str(issue, f"tabela {indicator}.issues") for issue in raw_issues)

    return RavltNormTable(
        indicator=indicator,
        range_ref=range_ref,
        rows=rows,
        min_score=min(numeric_scores),
        max_score=max(numeric_scores),
        issues=issues,
    )


def _parse_chart_values(value: object, context: str) -> tuple[float | None, ...]:
    values = _as_list(value, context)
    if len(values) != len(RAVLT_CHART_LABELS):
        raise RavltNormsError(f"Série do gráfico com tamanho inválido em {context}.")
    return tuple(
        _as_optional_number(item, f"{context}[{index}]") for index, item in enumerate(values)
    )


def _parse_age_band(value: object) -> RavltAgeBand:
    data = _as_dict(value, "faixa etária")
    code = _as_str(data.get("code"), "faixa etária.code")
    label = _as_str(data.get("label"), f"faixa etária {code}.label")
    min_age = _as_int(data.get("min_age"), f"faixa etária {code}.min_age")
    max_age_value = data.get("max_age")
    max_age = (
        None if max_age_value is None else _as_int(max_age_value, f"faixa etária {code}.max_age")
    )
    sheet = _as_str(data.get("sheet"), f"faixa etária {code}.sheet")

    tables_data = _as_dict(data.get("tables"), f"faixa etária {code}.tables")
    if set(tables_data) != set(RAVLT_INDICATOR_ORDER):
        raise RavltNormsError(f"Indicadores incompletos na faixa {code}.")
    tables = {
        indicator: _parse_table(tables_data[indicator], indicator)
        for indicator in RAVLT_INDICATOR_ORDER
    }

    chart_data = _as_dict(data.get("chart"), f"faixa etária {code}.chart")
    labels = _as_list(chart_data.get("labels"), f"faixa etária {code}.chart.labels")
    if tuple(_as_str(label, f"faixa etária {code}.chart.labels") for label in labels) != (
        RAVLT_CHART_LABELS
    ):
        raise RavltNormsError(f"Rótulos do gráfico divergentes na faixa {code}.")
    chart_expected = _parse_chart_values(
        chart_data.get("expected"), f"faixa etária {code}.chart.expected"
    )
    chart_minimum = _parse_chart_values(
        chart_data.get("minimum"), f"faixa etária {code}.chart.minimum"
    )

    return RavltAgeBand(
        code=code,
        label=label,
        min_age=min_age,
        max_age=max_age,
        sheet=sheet,
        tables=tables,
        chart_expected=chart_expected,
        chart_minimum=chart_minimum,
    )


def _validate_age_bands(age_bands: tuple[RavltAgeBand, ...]) -> None:
    if not age_bands:
        raise RavltNormsError("Nenhuma faixa etária normativa encontrada.")
    ordered = sorted(age_bands, key=lambda band: band.min_age)
    expected_min = RAVLT_MIN_AGE_YEARS
    for index, band in enumerate(ordered):
        if band.min_age != expected_min:
            raise RavltNormsError("Faixas etárias normativas com lacuna ou sobreposição.")
        if band.max_age is not None:
            if band.max_age < band.min_age:
                raise RavltNormsError(f"Faixa etária inválida: {band.code}.")
            expected_min = band.max_age + 1
        elif index != len(ordered) - 1:
            raise RavltNormsError("Faixa etária aberta deve ser a última.")
    if any(band.code != ordered[index].code for index, band in enumerate(age_bands)):
        raise RavltNormsError("Faixas etárias fora de ordem no arquivo normativo.")


def _calculate_checksum(data: dict[str, object]) -> str:
    payload = {key: value for key, value in data.items() if key != "checksum"}
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


@lru_cache(maxsize=1)
def load_ravlt_norms() -> RavltNorms:
    try:
        raw = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except OSError as exc:
        raise RavltNormsError("Arquivo de normas do RAVLT não encontrado.") from exc
    except json.JSONDecodeError as exc:
        raise RavltNormsError("Arquivo de normas do RAVLT inválido.") from exc

    data = _as_dict(raw, "ravlt_norms")
    schema_version = _as_int(data.get("schema_version"), "schema_version")
    if schema_version != EXPECTED_SCHEMA_VERSION:
        raise RavltNormsError("Versão de esquema das normas do RAVLT não suportada.")

    checksum = _as_str(data.get("checksum"), "checksum")
    if _calculate_checksum(data) != checksum:
        raise RavltNormsError("Checksum das normas do RAVLT não confere.")

    indicator_order = tuple(
        _as_str(item, "indicator_order")
        for item in _as_list(data.get("indicator_order"), "indicator_order")
    )
    if indicator_order != RAVLT_INDICATOR_ORDER:
        raise RavltNormsError("Ordem dos indicadores do RAVLT divergente.")

    raw_notes = _as_list(data.get("notes", []), "notes")
    notes = tuple(_as_str(note, "notes") for note in raw_notes)

    age_bands = tuple(
        _parse_age_band(item) for item in _as_list(data.get("age_bands"), "age_bands")
    )
    _validate_age_bands(age_bands)

    return RavltNorms(
        schema_version=schema_version,
        norm_version=_as_str(data.get("norm_version"), "norm_version"),
        source=_as_str(data.get("source"), "source"),
        source_sha256=_as_str(data.get("source_sha256"), "source_sha256"),
        checksum=checksum,
        notes=notes,
        age_bands=age_bands,
    )
