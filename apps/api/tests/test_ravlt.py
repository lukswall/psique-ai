import uuid
from dataclasses import replace
from datetime import date

import pytest
from app.core.errors import ApiError
from app.modules.assessments import ravlt_norms
from app.modules.assessments import service as assessments_service
from app.modules.assessments.ravlt_norms import load_ravlt_norms
from app.modules.assessments.schemas import (
    RavltAssessmentContent,
    RavltContentInput,
    assessment_content_input_adapter,
)
from app.modules.assessments.scoring import RavltScores, score_ravlt
from app.modules.patients.models import Patient

from tests.synthetic_ravlt import (
    SYNTHETIC_NORM_SOURCE,
    SYNTHETIC_NORM_VERSION,
)

ORG_ID = uuid.uuid4()
PATIENT_ID = uuid.uuid4()


def _scores(**overrides: object) -> RavltScores:
    values: dict[str, object] = {
        "a1": 5,
        "a2": 7,
        "a3": 9,
        "a4": 11,
        "a5": 12,
        "b1": 5,
        "a6": 10,
        "a7": 9,
        "r": 13,
    }
    values.update(overrides)
    return RavltScores(**values)  # type: ignore[arg-type]


def _content_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "instrument_code": "ravlt",
        "form": "full_form",
        "instrument_version": "Fixture sintética 2026",
        "respondent": "Psicólogo aplicador sintético",
        "application_date": "2026-12-10",
        "scores": {
            "a1": 5,
            "a2": 7,
            "a3": 9,
            "a4": 11,
            "a5": 12,
            "b1": 5,
            "a6": 10,
            "a7": 9,
            "r": 13,
            "recognition_hits": 48,
        },
        "interpretation": "Interpretação sintética do RAVLT.",
        "conversion_verified": True,
    }
    payload.update(overrides)
    return payload


def test_ravlt_norms_loads_synthetic_tables_and_age_bands(
    synthetic_ravlt_norms: None,
) -> None:
    norms = load_ravlt_norms()

    assert norms.norm_version == SYNTHETIC_NORM_VERSION
    assert norms.source == SYNTHETIC_NORM_SOURCE
    assert norms.checksum
    assert len(norms.age_bands) == 12
    assert sum(len(band.tables) for band in norms.age_bands) == 168
    assert all(len(band.tables) == 14 for band in norms.age_bands)
    assert norms.band_for_age(5) is None
    assert norms.band_for_age(6).code == "06-08"  # type: ignore[union-attr]
    assert norms.band_for_age(8).code == "06-08"  # type: ignore[union-attr]
    assert norms.band_for_age(9).code == "09-11"  # type: ignore[union-attr]
    assert norms.band_for_age(79).code == "71-79"  # type: ignore[union-attr]
    assert norms.band_for_age(80).code == "80+"  # type: ignore[union-attr]
    assert norms.band_for_age(99).code == "80+"  # type: ignore[union-attr]
    assert norms.age_bands[0].chart_expected[1] is None
    assert norms.age_bands[-1].tables["a1"].issues == ("Synthetic structural issue.",)

    table = norms.age_bands[0].tables["a1"]
    assert table.lookup_row(-1) is None
    above = table.lookup_row(999)
    assert above is not None
    assert above.percentile == ">95"


def test_load_ravlt_norms_reports_missing_and_invalid_files(
    monkeypatch: pytest.MonkeyPatch, tmp_path: object
) -> None:
    from pathlib import Path

    base = Path(str(tmp_path))
    missing = base / "missing.json"
    monkeypatch.setattr(ravlt_norms, "DATA_FILE", missing)
    ravlt_norms.load_ravlt_norms.cache_clear()
    with pytest.raises(ravlt_norms.RavltNormsError, match="não encontrado"):
        load_ravlt_norms()

    invalid = base / "invalid.json"
    invalid.write_text("{invalido", encoding="utf-8")
    monkeypatch.setattr(ravlt_norms, "DATA_FILE", invalid)
    ravlt_norms.load_ravlt_norms.cache_clear()
    with pytest.raises(ravlt_norms.RavltNormsError, match="inválido"):
        load_ravlt_norms()
    ravlt_norms.load_ravlt_norms.cache_clear()


def test_load_ravlt_norms_rejects_tampered_checksum(
    synthetic_ravlt_norms: None, monkeypatch: pytest.MonkeyPatch, tmp_path: object
) -> None:
    from pathlib import Path

    from tests.synthetic_ravlt import build_synthetic_ravlt_payload

    payload = build_synthetic_ravlt_payload()
    payload["norm_version"] = "tampered"
    tampered = Path(str(tmp_path)) / "tampered.json"
    import json

    tampered.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(ravlt_norms, "DATA_FILE", tampered)
    ravlt_norms.load_ravlt_norms.cache_clear()
    with pytest.raises(ravlt_norms.RavltNormsError, match="Checksum"):
        load_ravlt_norms()
    ravlt_norms.load_ravlt_norms.cache_clear()


def test_score_ravlt_calculates_derived_scores_and_percentiles(
    synthetic_ravlt_norms: None,
) -> None:
    result = score_ravlt(_scores(), 8)
    indicators = {item.code: item for item in result.indicators}

    assert result.age_band_code == "06-08"
    assert result.norm_version == SYNTHETIC_NORM_VERSION
    assert result.norm_source == SYNTHETIC_NORM_SOURCE
    assert result.norms_checksum
    assert result.warnings == ()
    assert indicators["total"].score == 44
    assert indicators["total"].percentile == ">95"
    assert indicators["total"].classification == "Superior"
    assert indicators["alt"].score == 19
    assert indicators["alt"].percentile == "75"
    assert indicators["alt"].classification == "Médio superior"
    assert indicators["ve"].score == pytest.approx(0.9)
    assert indicators["ip"].score == pytest.approx(1)
    assert indicators["ir"].score == pytest.approx(10 / 12)
    assert indicators["a1"].score == 5
    assert indicators["a1"].percentile == "25"
    assert indicators["a1"].classification == "Médio inferior"
    assert indicators["total"].status == "ok"
    assert indicators["alt"].label == "ALT"
    assert indicators["alt"].full_name == "Aprendizagem ao longo das tentativas"
    assert indicators["alt"].cognitive_function == "Capacidade de reter e recuperar conteúdo"
    assert indicators["total"].full_name == "Escore total"
    assert indicators["ve"].full_name == "Velocidade de esquecimento"
    assert indicators["ip"].full_name == "Interferência proativa"
    assert indicators["ir"].full_name == "Interferência retroativa"
    assert indicators["a1"].full_name is None
    assert indicators["a1"].cognitive_function == "Memória episódica verbal"
    assert indicators["b1"].cognitive_function == "Lista de interferência (distrator)"
    assert indicators["r"].percentile == "rótulo-sintético"
    assert indicators["r"].classification is None
    assert indicators["r"].status == "ok"
    assert "sem classificação validada" in (indicators["r"].note or "")
    assert len(result.chart) == 13
    assert result.chart[0].code == "a1"
    assert result.chart[-1].code == "ir"
    assert result.chart[1].expected is None


def test_score_ravlt_marks_zero_denominators_as_not_calculable(
    synthetic_ravlt_norms: None,
) -> None:
    result = score_ravlt(
        RavltScores(a1=0, a2=0, a3=0, a4=0, a5=0, b1=0, a6=0, a7=0, r=-35),
        8,
    )
    indicators = {item.code: item for item in result.indicators}

    for code in ("ve", "ip", "ir"):
        assert indicators[code].score is None
        assert indicators[code].percentile is None
        assert indicators[code].classification is None
        assert indicators[code].status == "not_calculable"
        assert "divisão por zero" in (indicators[code].note or "")
    assert indicators["total"].score == 0
    assert indicators["total"].status == "ok"


def test_score_ravlt_handles_empty_cell_and_below_minimum(
    synthetic_ravlt_norms: None,
) -> None:
    empty_cell = score_ravlt(_scores(b1=7), 8)
    b1 = next(item for item in empty_cell.indicators if item.code == "b1")
    assert b1.score == 7
    assert b1.percentile is None
    assert b1.classification is None
    assert b1.status == "norm_unavailable"
    assert "célula vazia" in (b1.note or "")

    below_min = score_ravlt(
        RavltScores(a1=5, a2=0, a3=0, a4=0, a5=0, b1=5, a6=10, a7=10, r=13),
        8,
    )
    alt = next(item for item in below_min.indicators if item.code == "alt")
    assert alt.score == -20
    assert alt.percentile is None
    assert alt.status == "norm_unavailable"
    assert "fora da cobertura" in (alt.note or "")


def test_score_ravlt_above_max_coverage_uses_last_numeric_row(
    synthetic_ravlt_norms: None,
) -> None:
    result = score_ravlt(_scores(a2=15, a3=15, a4=15), 8)
    alt = next(item for item in result.indicators if item.code == "alt")

    assert alt.score == 37
    assert alt.percentile == ">95"
    assert alt.classification == "Superior"
    assert alt.status == "ok"


def test_score_ravlt_flags_open_age_band_and_structural_issue(
    synthetic_ravlt_norms: None,
) -> None:
    result = score_ravlt(_scores(), 80)

    assert result.age_band_code == "80+"
    assert any("limite superior" in warning for warning in result.warnings)
    assert any("particularidades estruturais" in warning for warning in result.warnings)


def test_score_ravlt_rejects_age_below_six(synthetic_ravlt_norms: None) -> None:
    with pytest.raises(ValueError, match="6 anos completos"):
        score_ravlt(_scores(), 5)


def test_score_ravlt_validates_raw_scores() -> None:
    with pytest.raises(ValueError, match="escore A1 deve ser inteiro de 0 a 15"):
        score_ravlt(replace(_scores(), a1=16), 8)
    with pytest.raises(ValueError, match="escore R deve ser inteiro de -50 a 15"):
        score_ravlt(replace(_scores(), r=16), 8)
    with pytest.raises(ValueError, match="acertos de reconhecimento"):
        score_ravlt(replace(_scores(), recognition_hits=51), 8)


def test_score_ravlt_reports_missing_norm_file(
    monkeypatch: pytest.MonkeyPatch, tmp_path: object
) -> None:
    from pathlib import Path

    monkeypatch.setattr(ravlt_norms, "DATA_FILE", Path(str(tmp_path)) / "missing.json")
    ravlt_norms.load_ravlt_norms.cache_clear()
    try:
        with pytest.raises(ValueError, match="não encontrado"):
            score_ravlt(_scores(), 8)
    finally:
        ravlt_norms.load_ravlt_norms.cache_clear()


def test_build_content_ravlt_adds_age_band_and_normative_traceability(
    synthetic_ravlt_norms: None,
) -> None:
    patient = Patient(
        id=PATIENT_ID,
        organization_id=ORG_ID,
        full_name="Paciente Sintético Alfa",
        birth_date=date(2018, 9, 15),
    )
    content_input = assessment_content_input_adapter.validate_python(_content_payload())
    assert isinstance(content_input, RavltContentInput)
    built = assessments_service._build_content(content_input, patient)

    assert isinstance(built, RavltAssessmentContent)
    assert built.age_at_application == "8 anos e 2 meses"
    assert built.age_years == 8
    assert built.age_in_months == 98
    assert built.age_band_code == "06-08"
    assert built.age_band_label == "6 a 8 anos"
    assert built.norm_version == SYNTHETIC_NORM_VERSION
    assert built.norm_source == SYNTHETIC_NORM_SOURCE
    assert built.norms_checksum
    assert len(built.indicators) == 14
    assert all(item.cognitive_function for item in built.indicators)
    assert next(item for item in built.indicators if item.code == "alt").full_name == (
        "Aprendizagem ao longo das tentativas"
    )
    assert built.chart.note
    assert len(built.chart.points) == 13
    assert assessments_service._primary_score(built) == 44


def test_build_content_ravlt_rejects_age_below_six(
    synthetic_ravlt_norms: None,
) -> None:
    patient = Patient(
        id=PATIENT_ID,
        organization_id=ORG_ID,
        full_name="Paciente Sintético Alfa",
        birth_date=date(2022, 6, 10),
    )
    content_input = assessment_content_input_adapter.validate_python(_content_payload())

    with pytest.raises(ApiError) as exc_info:
        assessments_service._build_content(content_input, patient)
    assert exc_info.value.status_code == 422
    assert "6 anos completos" in exc_info.value.message
