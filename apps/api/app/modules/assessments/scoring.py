from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from typing import Literal

from app.modules.assessments.constants import (
    RAVLT_CHART_CODES,
    RAVLT_CHART_LABELS,
    RAVLT_INDICATOR_COGNITIVE_FUNCTIONS,
    RAVLT_INDICATOR_FULL_NAMES,
    RAVLT_INDICATOR_LABELS,
    RAVLT_INDICATOR_ORDER,
    RAVLT_OPEN_AGE_NOTE,
    RAVLT_PERCENTILE_CLASSIFICATIONS,
    RAVLT_STRUCTURAL_WARNING,
    RAVLT_TRIAL_CODES,
)
from app.modules.assessments.ravlt_norms import (
    RavltAgeBand,
    RavltNormsError,
    load_ravlt_norms,
)


class ScoringError(ValueError):
    """Erro de conferência das pontuações de itens."""


class RavltScoringError(ValueError):
    """Erro de validação ou de conversão normativa do RAVLT."""


@dataclass(frozen=True)
class ItemScoreTrace:
    basal_start: int
    basal_end: int
    ceiling_start: int
    ceiling_end: int
    raw_score: int


@dataclass(frozen=True)
class AgeAtApplication:
    label: str
    years: int
    total_months: int


def _consecutive_runs(scores: Sequence[int], target: int) -> list[tuple[int, int]]:
    runs: list[tuple[int, int]] = []
    start: int | None = None

    for index, value in enumerate(scores):
        if value == target:
            if start is None:
                start = index
        elif start is not None:
            if index - start >= 4:
                runs.append((start, index - 1))
            start = None

    if start is not None and len(scores) - start >= 4:
        runs.append((start, len(scores) - 1))

    return runs


def score_interview_sequence(scores: Sequence[int]) -> ItemScoreTrace:
    """Calcula o escore bruto pela regra de base/teto da entrevista abrangente.

    A sequência deve conter as pontuações dos itens na ordem do formulário.
    Itens anteriores à base recebem 2; itens posteriores ao teto recebem 0.
    """

    normalized = list(scores)
    if not normalized:
        raise ScoringError("Informe as pontuações dos itens.")
    if any(value not in (0, 1, 2) for value in normalized):
        raise ScoringError("As pontuações dos itens devem ser 0, 1 ou 2.")

    basal_runs = _consecutive_runs(normalized, 2)
    ceiling_runs = _consecutive_runs(normalized, 0)

    if not basal_runs:
        raise ScoringError(
            "Base não identificada: são necessários quatro ou mais itens consecutivos com 2."
        )
    if not ceiling_runs:
        raise ScoringError(
            "Teto não identificado: são necessários quatro ou mais itens consecutivos com 0."
        )

    basal_start, basal_end = basal_runs[-1]
    ceiling_start, ceiling_end = ceiling_runs[0]

    if ceiling_start <= basal_end:
        raise ScoringError("O teto deve ocorrer depois da base na sequência informada.")

    raw_score = (basal_start * 2) + sum(normalized[basal_start : ceiling_end + 1])
    return ItemScoreTrace(
        basal_start=basal_start + 1,
        basal_end=basal_end + 1,
        ceiling_start=ceiling_start + 1,
        ceiling_end=ceiling_end + 1,
        raw_score=raw_score,
    )


def calculate_age_at_application(birth_date: date, application_date: date) -> AgeAtApplication:
    if application_date > date.today():
        raise ValueError("Data da aplicação não pode estar no futuro.")
    if application_date < birth_date:
        raise ValueError("Data da aplicação não pode ser anterior ao nascimento.")

    total_months = (application_date.year - birth_date.year) * 12
    total_months += application_date.month - birth_date.month
    if application_date.day < birth_date.day:
        total_months -= 1
    total_months = max(total_months, 0)

    years, months = divmod(total_months, 12)
    if years and months:
        label = f"{years} anos e {months} meses"
    elif years:
        label = f"{years} anos"
    else:
        label = f"{months} meses"

    return AgeAtApplication(label=label, years=years, total_months=total_months)


RavltIndicatorStatus = Literal["ok", "not_calculable", "norm_unavailable"]


@dataclass(frozen=True)
class RavltScores:
    a1: int
    a2: int
    a3: int
    a4: int
    a5: int
    b1: int
    a6: int
    a7: int
    r: int
    recognition_hits: int | None = None


@dataclass(frozen=True)
class RavltIndicatorScore:
    code: str
    label: str
    full_name: str | None
    cognitive_function: str
    score: int | float | None
    percentile: str | None
    classification: str | None
    status: RavltIndicatorStatus
    note: str | None


@dataclass(frozen=True)
class RavltChartPoint:
    code: str
    label: str
    expected: float | None
    minimum: float | None


@dataclass(frozen=True)
class RavltScoringResult:
    age_band_code: str
    age_band_label: str
    age_years: int
    norm_version: str
    norm_source: str
    norms_checksum: str
    indicators: tuple[RavltIndicatorScore, ...]
    chart: tuple[RavltChartPoint, ...]
    warnings: tuple[str, ...]


def _validate_ravlt_scores(scores: RavltScores) -> None:
    for code in RAVLT_TRIAL_CODES:
        value = getattr(scores, code)
        if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 15:
            label = RAVLT_INDICATOR_LABELS[code]
            raise RavltScoringError(f"O escore {label} deve ser inteiro de 0 a 15.")
    if isinstance(scores.r, bool) or not isinstance(scores.r, int) or not -50 <= scores.r <= 15:
        raise RavltScoringError("O escore R deve ser inteiro de -50 a 15.")
    if scores.recognition_hits is not None:
        hits = scores.recognition_hits
        if isinstance(hits, bool) or not isinstance(hits, int) or not 0 <= hits <= 50:
            raise RavltScoringError("Os acertos de reconhecimento devem ser inteiros de 0 a 50.")


def _ratio(numerator: int, denominator: int) -> float | None:
    return None if denominator == 0 else numerator / denominator


def _unavailable_note(status: RavltIndicatorStatus) -> str:
    if status == "not_calculable":
        return "Não calculável: denominador igual a zero."
    return "Sem percentil: escore fora da cobertura da tabela normativa desta faixa."


def _indicator(
    code: str,
    band: RavltAgeBand,
    score: int | float | None,
    *,
    zero_denominator_note: str | None = None,
) -> RavltIndicatorScore:
    label = RAVLT_INDICATOR_LABELS[code]
    full_name = RAVLT_INDICATOR_FULL_NAMES.get(code)
    cognitive_function = RAVLT_INDICATOR_COGNITIVE_FUNCTIONS[code]
    if score is None:
        return RavltIndicatorScore(
            code=code,
            label=label,
            full_name=full_name,
            cognitive_function=cognitive_function,
            score=None,
            percentile=None,
            classification=None,
            status="not_calculable",
            note=zero_denominator_note or _unavailable_note("not_calculable"),
        )

    row = band.tables[code].lookup_row(float(score))
    if row is None:
        return RavltIndicatorScore(
            code=code,
            label=label,
            full_name=full_name,
            cognitive_function=cognitive_function,
            score=score,
            percentile=None,
            classification=None,
            status="norm_unavailable",
            note=_unavailable_note("norm_unavailable"),
        )
    if row.percentile is None:
        return RavltIndicatorScore(
            code=code,
            label=label,
            full_name=full_name,
            cognitive_function=cognitive_function,
            score=score,
            percentile=None,
            classification=None,
            status="norm_unavailable",
            note="Sem percentil: célula vazia na tabela normativa desta faixa.",
        )

    percentile = row.percentile
    classification = RAVLT_PERCENTILE_CLASSIFICATIONS.get(percentile)
    note = None
    if classification is None:
        note = f"Percentil {percentile} sem classificação validada na tabela auxiliar."
    return RavltIndicatorScore(
        code=code,
        label=label,
        full_name=full_name,
        cognitive_function=cognitive_function,
        score=score,
        percentile=percentile,
        classification=classification,
        status="ok",
        note=note,
    )


def score_ravlt(scores: RavltScores, age_years: int) -> RavltScoringResult:
    """Calcula os 14 indicadores do RAVLT e consulta a versão normativa vinculada."""

    _validate_ravlt_scores(scores)
    try:
        norms = load_ravlt_norms()
    except RavltNormsError as exc:
        raise RavltScoringError(str(exc)) from exc

    band = norms.band_for_age(age_years)
    if band is None:
        raise RavltScoringError(
            "O RAVLT está disponível a partir de 6 anos completos na data da aplicação."
        )

    total = scores.a1 + scores.a2 + scores.a3 + scores.a4 + scores.a5
    alt = total - 5 * scores.a1
    values: dict[str, int | float | None] = {
        "a1": scores.a1,
        "a2": scores.a2,
        "a3": scores.a3,
        "a4": scores.a4,
        "a5": scores.a5,
        "b1": scores.b1,
        "a6": scores.a6,
        "a7": scores.a7,
        "r": scores.r,
        "total": total,
        "alt": alt,
        "ve": _ratio(scores.a7, scores.a6),
        "ip": _ratio(scores.b1, scores.a1),
        "ir": _ratio(scores.a6, scores.a5),
    }
    denominator_notes = {
        "ve": "Não calculável: A6 = 0 (divisão por zero).",
        "ip": "Não calculável: A1 = 0 (divisão por zero).",
        "ir": "Não calculável: A5 = 0 (divisão por zero).",
    }
    indicators = tuple(
        _indicator(
            code,
            band,
            values[code],
            zero_denominator_note=denominator_notes.get(code),
        )
        for code in RAVLT_INDICATOR_ORDER
    )

    chart = tuple(
        RavltChartPoint(
            code=code,
            label=label,
            expected=band.chart_expected[index],
            minimum=band.chart_minimum[index],
        )
        for index, (code, label) in enumerate(
            zip(RAVLT_CHART_CODES, RAVLT_CHART_LABELS, strict=True)
        )
    )

    warnings: list[str] = []
    if age_years >= 80:
        warnings.append(RAVLT_OPEN_AGE_NOTE)
    if any(table.issues for table in band.tables.values()):
        warnings.append(RAVLT_STRUCTURAL_WARNING)

    return RavltScoringResult(
        age_band_code=band.code,
        age_band_label=band.label,
        age_years=age_years,
        norm_version=norms.norm_version,
        norm_source=norms.source,
        norms_checksum=norms.checksum,
        indicators=indicators,
        chart=chart,
        warnings=tuple(warnings),
    )
