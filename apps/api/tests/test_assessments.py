import uuid
from datetime import UTC, date, datetime

import pytest
from app.core.config import Settings, get_settings
from app.core.errors import ApiError
from app.db.session import get_authenticated_db
from app.main import app
from app.modules.assessments import service as assessments_service
from app.modules.assessments.models import Assessment
from app.modules.assessments.schemas import (
    AssessmentCreate,
    AssessmentDetailResponse,
    AssessmentSummaryResponse,
    RavltAssessmentContent,
    RavltContentInput,
    RavltIndicatorResult,
    Rias2AssessmentContent,
    Rias2ContentInput,
    VinelandAssessmentContent,
    VinelandContentInput,
    assessment_content_adapter,
    assessment_content_input_adapter,
    validate_persisted_content,
)
from app.modules.assessments.scoring import (
    ScoringError,
    calculate_age_at_application,
    score_interview_sequence,
)
from app.modules.identity.auth import AuthUser, get_current_user
from app.modules.identity.supabase_admin import get_supabase_admin
from app.modules.patients.models import Patient
from fastapi.testclient import TestClient
from pydantic import ValidationError

ORG_ID = uuid.uuid4()
USER_ID = uuid.uuid4()
PATIENT_ID = uuid.uuid4()
ASSESSMENT_ID = uuid.uuid4()


def subdomain(
    code: str,
    *,
    raw_score: int = 20,
    v_scale: int = 10,
    scoring_method: str = "manual",
    item_scores: list[int] | None = None,
) -> dict[str, object]:
    return {
        "code": code,
        "raw_score": raw_score,
        "v_scale": v_scale,
        "scoring_method": scoring_method,
        "item_scores": item_scores or [],
        "age_equivalent": None,
        "gsv": None,
    }


def content_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "instrument_code": "vineland3",
        "form": "interview_comprehensive",
        "instrument_version": "Adaptação brasileira",
        "respondent": "Responsável sintético",
        "application_date": "2026-12-10",
        "subdomains": [
            subdomain("communication_receptive"),
            subdomain("communication_expressive"),
            subdomain("communication_written"),
            subdomain("daily_living_personal"),
            subdomain("daily_living_domestic"),
            subdomain("daily_living_community"),
            subdomain("socialization_interpersonal"),
            subdomain("socialization_play_leisure"),
            subdomain("socialization_coping"),
        ],
        "domains": [
            {"code": "communication", "standard_score": 85, "percentile": 16},
            {"code": "daily_living", "standard_score": 90, "percentile": 25},
            {"code": "socialization", "standard_score": 80, "percentile": 9},
        ],
        "abc": {"standard_score": 84, "percentile": 14},
        "maladaptive": {
            "internalizing_v": 12,
            "externalizing_v": 10,
            "critical_items": "Nenhum item crítico sintético.",
        },
        "interpretation": "Interpretação sintética para teste.",
        "conversion_verified": True,
    }
    payload.update(overrides)
    return payload


def rias_subtest(code: str, *, raw_score: int = 10, t_score: int = 50) -> dict[str, object]:
    return {"code": code, "raw_score": raw_score, "t_score": t_score}


def rias_index(code: str, *, standard_score: int = 100) -> dict[str, object]:
    return {"code": code, "standard_score": standard_score, "percentile": 50}


def rias_core_subtests() -> list[dict[str, object]]:
    return [
        rias_subtest("verbal_reasoning"),
        rias_subtest("guess_what"),
        rias_subtest("odd_item_out"),
        rias_subtest("what_is_missing"),
    ]


def rias_core_indexes() -> list[dict[str, object]]:
    return [
        rias_index("cix", standard_score=100),
        rias_index("vix", standard_score=98),
        rias_index("nix", standard_score=102),
    ]


def rias_content_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "instrument_code": "rias2",
        "form": "full_battery",
        "instrument_version": "Edição licenciada 2015",
        "respondent": "Psicólogo aplicador sintético",
        "application_date": "2026-12-10",
        "subtests": rias_core_subtests(),
        "indexes": rias_core_indexes(),
        "interpretation": "Interpretação sintética do RIAS-2.",
        "conversion_verified": True,
    }
    payload.update(overrides)
    return payload


def rias_full_content_payload() -> dict[str, object]:
    payload = rias_content_payload()
    payload["subtests"] = [
        *rias_core_subtests(),
        rias_subtest("verbal_memory"),
        rias_subtest("nonverbal_memory"),
        rias_subtest("speeded_processing_verbal"),
        rias_subtest("speeded_processing_nonverbal"),
    ]
    payload["indexes"] = [
        *rias_core_indexes(),
        rias_index("cmx", standard_score=95),
        rias_index("spi", standard_score=105),
    ]
    return payload


def ravlt_scores(**overrides: object) -> dict[str, object]:
    scores: dict[str, object] = {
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
    }
    scores.update(overrides)
    return scores


def ravlt_content_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "instrument_code": "ravlt",
        "form": "full_form",
        "instrument_version": "Fixture sintética 2026",
        "respondent": "Psicólogo aplicador sintético",
        "application_date": "2026-12-10",
        "scores": ravlt_scores(),
        "interpretation": "Interpretação sintética do RAVLT.",
        "conversion_verified": True,
    }
    payload.update(overrides)
    return payload


def validate_input(payload: dict[str, object]) -> object:
    return assessment_content_input_adapter.validate_python(payload)


def stored_content() -> VinelandAssessmentContent:
    data = content_payload()
    data["age_at_application"] = "8 anos e 3 meses"
    data["age_years"] = 8
    data["age_in_months"] = 99
    return assessment_content_adapter.validate_python(data)


def rias_stored_content() -> Rias2AssessmentContent:
    data = rias_content_payload()
    data["age_at_application"] = "8 anos e 3 meses"
    data["age_years"] = 8
    data["age_in_months"] = 99
    return assessment_content_adapter.validate_python(data)


def ravlt_stored_content() -> RavltAssessmentContent:
    patient = Patient(
        id=PATIENT_ID,
        organization_id=ORG_ID,
        full_name="Paciente Sintético Alfa",
        birth_date=date(2018, 9, 15),
    )
    content_input = assessment_content_input_adapter.validate_python(ravlt_content_payload())
    assert isinstance(content_input, RavltContentInput)
    built = assessments_service._build_content(content_input, patient)
    assert isinstance(built, RavltAssessmentContent)
    return built


def summary() -> AssessmentSummaryResponse:
    now = datetime.now(UTC)
    return AssessmentSummaryResponse(
        id=ASSESSMENT_ID,
        patient_id=PATIENT_ID,
        patient_name="Paciente Sintético Alfa",
        instrument_code="vineland3",
        instrument_name="Vineland-3",
        form="interview_comprehensive",
        application_date=date(2026, 12, 10),
        age_at_application="8 anos e 3 meses",
        primary_score=84,
        primary_score_label="ABC",
        created_at=now,
    )


def detail() -> AssessmentDetailResponse:
    return AssessmentDetailResponse(
        **summary().model_dump(),
        instrument_version="Adaptação brasileira",
        respondent="Responsável sintético",
        content=stored_content(),
        content_hash="a" * 64,
    )


def rias_summary() -> AssessmentSummaryResponse:
    return AssessmentSummaryResponse(
        id=ASSESSMENT_ID,
        patient_id=PATIENT_ID,
        patient_name="Paciente Sintético Alfa",
        instrument_code="rias2",
        instrument_name="RIAS-2",
        form="full_battery",
        application_date=date(2026, 12, 10),
        age_at_application="8 anos e 3 meses",
        primary_score=100,
        primary_score_label="CIX",
        created_at=datetime.now(UTC),
    )


def rias_detail() -> AssessmentDetailResponse:
    return AssessmentDetailResponse(
        **rias_summary().model_dump(),
        instrument_version="Edição licenciada 2015",
        respondent="Psicólogo aplicador sintético",
        content=rias_stored_content(),
        content_hash="b" * 64,
    )


def ravlt_summary() -> AssessmentSummaryResponse:
    return AssessmentSummaryResponse(
        id=ASSESSMENT_ID,
        patient_id=PATIENT_ID,
        patient_name="Paciente Sintético Alfa",
        instrument_code="ravlt",
        instrument_name="RAVLT",
        form="full_form",
        application_date=date(2026, 12, 10),
        age_at_application="8 anos e 2 meses",
        primary_score=44,
        primary_score_label="Total (A1-A5)",
        created_at=datetime.now(UTC),
    )


def ravlt_detail() -> AssessmentDetailResponse:
    return AssessmentDetailResponse(
        **ravlt_summary().model_dump(),
        instrument_version="Fixture sintética 2026",
        respondent="Psicólogo aplicador sintético",
        content=ravlt_stored_content(),
        content_hash="c" * 64,
    )


def test_score_interview_sequence_uses_highest_basal_and_lowest_ceiling() -> None:
    trace = score_interview_sequence([2, 2, 2, 2, 1, 2, 2, 2, 2, 0, 0, 0, 0, 1, 1])

    assert (trace.basal_start, trace.basal_end) == (6, 9)
    assert (trace.ceiling_start, trace.ceiling_end) == (10, 13)
    assert trace.raw_score == 18


def test_score_interview_sequence_assigns_two_before_basal() -> None:
    trace = score_interview_sequence([1, 1, 2, 2, 2, 2, 1, 0, 0, 0, 0])

    assert (trace.basal_start, trace.basal_end) == (3, 6)
    assert (trace.ceiling_start, trace.ceiling_end) == (8, 11)
    assert trace.raw_score == 13


@pytest.mark.parametrize(
    ("scores", "message"),
    [
        ([], "Informe as pontuações"),
        ([2, 2, 1], "Base não identificada"),
        ([2, 2, 2, 2, 0, 0, 1], "Teto não identificado"),
        ([0, 0, 0, 0, 2, 2, 2, 2], "teto deve ocorrer depois da base"),
    ],
)
def test_score_interview_sequence_rejects_incomplete_sequences(
    scores: list[int], message: str
) -> None:
    with pytest.raises((ScoringError, ValueError), match=message):
        score_interview_sequence(scores)


def test_score_interview_sequence_rejects_invalid_item_values() -> None:
    with pytest.raises(ScoringError, match="0, 1 ou 2"):
        score_interview_sequence([2, 2, 2, 2, 3, 0, 0, 0, 0])


def test_calculate_age_at_application() -> None:
    age = calculate_age_at_application(date(2018, 9, 15), date(2026, 12, 10))

    assert age.label == "8 anos e 2 meses"
    assert age.years == 8
    assert age.total_months == 98


def test_calculate_age_rejects_application_before_birth() -> None:
    with pytest.raises(ValueError, match="anterior ao nascimento"):
        calculate_age_at_application(date(2020, 1, 1), date(2019, 1, 1))


def test_content_schema_accepts_complete_payload() -> None:
    content = validate_input(content_payload())

    assert isinstance(content, VinelandContentInput)
    assert content.instrument_code == "vineland3"
    assert len(content.subdomains) == 9
    assert content.abc.standard_score == 84


def test_content_schema_rejects_missing_required_subdomain() -> None:
    payload = content_payload()
    payload["subdomains"] = payload["subdomains"][:-1]  # type: ignore[index]

    with pytest.raises(ValidationError):
        validate_input(payload)


def test_content_schema_rejects_duplicate_subdomain() -> None:
    payload = content_payload()
    subdomains = payload["subdomains"]
    assert isinstance(subdomains, list)
    subdomains[1] = subdomains[0]

    with pytest.raises(ValidationError):
        validate_input(payload)


def test_content_schema_rejects_item_scoring_for_other_forms() -> None:
    payload = content_payload(
        form="parent_caregiver_comprehensive",
        subdomains=[
            subdomain(
                "communication_receptive",
                scoring_method="items",
                item_scores=[2, 2, 2, 2, 0, 0, 0, 0],
            ),
            *content_payload()["subdomains"][1:],  # type: ignore[index]
        ],
    )

    with pytest.raises(ValidationError):
        validate_input(payload)


def test_content_schema_accepts_domain_level_form_without_subdomains() -> None:
    payload = content_payload(form="parent_caregiver_domains", subdomains=[])

    content = validate_input(payload)

    assert isinstance(content, VinelandContentInput)
    assert content.subdomains == []
    assert len(content.domains) == 3


def test_content_schema_rejects_subdomains_for_domain_level_form() -> None:
    with pytest.raises(ValidationError, match="não produzem escores por subdomínio"):
        validate_input(content_payload(form="teacher_domains"))


def test_content_schema_rejects_unverified_conversion() -> None:
    with pytest.raises(ValidationError):
        validate_input(content_payload(conversion_verified=False))


def test_content_schema_validates_confidence_interval() -> None:
    payload = content_payload()
    domains = payload["domains"]
    assert isinstance(domains, list)
    domains[0] = {"code": "communication", "standard_score": 85, "ci_lower": 80, "ci_upper": 84}

    with pytest.raises(ValidationError):
        validate_input(payload)


def test_rias2_content_schema_accepts_core_payload() -> None:
    content = validate_input(rias_content_payload())

    assert isinstance(content, Rias2ContentInput)
    assert content.instrument_code == "rias2"
    assert content.form == "full_battery"
    assert len(content.subtests) == 4
    assert len(content.indexes) == 3


def test_rias2_content_schema_accepts_optional_memory_and_speeded() -> None:
    content = validate_input(rias_full_content_payload())

    assert isinstance(content, Rias2ContentInput)
    assert len(content.subtests) == 8
    assert len(content.indexes) == 5


def test_rias2_content_schema_rejects_missing_required_subtest() -> None:
    payload = rias_content_payload(
        subtests=[*rias_core_subtests()[:-1], rias_subtest("verbal_memory")]
    )

    with pytest.raises(ValidationError, match="quatro subtestes de raciocínio"):
        validate_input(payload)


def test_rias2_content_schema_rejects_duplicate_subtest() -> None:
    subtests = rias_core_subtests()
    subtests[1] = subtests[0]

    with pytest.raises(ValidationError, match="Subteste repetido"):
        validate_input(rias_content_payload(subtests=subtests))


def test_rias2_content_schema_rejects_partial_memory_subtests() -> None:
    payload = rias_content_payload(
        subtests=[*rias_core_subtests(), rias_subtest("verbal_memory")],
        indexes=[*rias_core_indexes(), rias_index("cmx")],
    )

    with pytest.raises(ValidationError, match="dois subtestes de memória"):
        validate_input(payload)


def test_rias2_content_schema_requires_matching_memory_index() -> None:
    memory_subtests = [
        *rias_core_subtests(),
        rias_subtest("verbal_memory"),
        rias_subtest("nonverbal_memory"),
    ]
    with pytest.raises(ValidationError, match="CMX"):
        validate_input(rias_content_payload(subtests=memory_subtests))
    with pytest.raises(ValidationError, match="CMX"):
        validate_input(rias_content_payload(indexes=[*rias_core_indexes(), rias_index("cmx")]))


def test_rias2_content_schema_rejects_partial_speeded_subtests() -> None:
    payload = rias_content_payload(
        subtests=[*rias_core_subtests(), rias_subtest("speeded_processing_verbal")],
        indexes=[*rias_core_indexes(), rias_index("spi")],
    )

    with pytest.raises(ValidationError, match="dois subtestes de processamento rápido"):
        validate_input(payload)


def test_rias2_content_schema_requires_matching_speeded_index() -> None:
    speeded_subtests = [
        *rias_core_subtests(),
        rias_subtest("speeded_processing_verbal"),
        rias_subtest("speeded_processing_nonverbal"),
    ]
    with pytest.raises(ValidationError, match="SPI"):
        validate_input(rias_content_payload(subtests=speeded_subtests))
    with pytest.raises(ValidationError, match="SPI"):
        validate_input(rias_content_payload(indexes=[*rias_core_indexes(), rias_index("spi")]))


def test_rias2_content_schema_rejects_invalid_indexes() -> None:
    duplicate = [*rias_core_indexes(), rias_index("cix")]
    with pytest.raises(ValidationError, match="Índice repetido"):
        validate_input(rias_content_payload(indexes=duplicate))
    missing_required = [rias_core_indexes()[0], rias_core_indexes()[1], rias_index("cmx")]
    with pytest.raises(ValidationError, match="CIX, VIX e NIX"):
        validate_input(rias_content_payload(indexes=missing_required))


def test_rias2_content_schema_validates_scores_and_confirmation() -> None:
    invalid_t_score = [
        rias_subtest("verbal_reasoning", t_score=0),
        *rias_core_subtests()[1:],
    ]
    with pytest.raises(ValidationError):
        validate_input(rias_content_payload(subtests=invalid_t_score))
    with pytest.raises(ValidationError):
        validate_input(rias_content_payload(conversion_verified=False))
    with pytest.raises(ValidationError):
        validate_input(
            rias_content_payload(
                indexes=[
                    {
                        "code": "cix",
                        "standard_score": 100,
                        "ci_lower": 90,
                        "ci_upper": 95,
                    },
                    *rias_core_indexes()[1:],
                ]
            )
        )


def test_build_content_rias2_adds_age_and_primary_score() -> None:
    patient = Patient(
        id=PATIENT_ID,
        organization_id=ORG_ID,
        full_name="Paciente Sintético Alfa",
        birth_date=date(2018, 9, 15),
    )
    content_input = assessment_content_input_adapter.validate_python(rias_content_payload())
    built = assessments_service._build_content(content_input, patient)

    assert isinstance(built, Rias2AssessmentContent)
    assert built.age_at_application == "8 anos e 2 meses"
    assert built.age_years == 8
    assert built.age_in_months == 98
    assert assessments_service._primary_score(built) == 100


def test_build_content_rias2_rejects_application_before_birth() -> None:
    patient = Patient(
        id=PATIENT_ID,
        organization_id=ORG_ID,
        full_name="Paciente Sintético Alfa",
        birth_date=date(2018, 9, 15),
    )
    content_input = assessment_content_input_adapter.validate_python(
        rias_content_payload(application_date="2010-01-01")
    )

    with pytest.raises(ApiError) as exc_info:
        assessments_service._build_content(content_input, patient)
    assert exc_info.value.status_code == 422


def test_persisted_content_validator_supports_both_instruments() -> None:
    vineland = stored_content()
    rias = rias_stored_content()

    assert isinstance(vineland, VinelandAssessmentContent)
    assert isinstance(rias, Rias2AssessmentContent)
    assert validate_persisted_content(rias.model_dump()) == rias


def test_assessment_create_validates_instrument_payload() -> None:
    created = AssessmentCreate.model_validate(
        {"patient_id": str(PATIENT_ID), "content": rias_content_payload()}
    )

    assert isinstance(created.content, Rias2ContentInput)


def test_ravlt_content_schema_accepts_complete_payload() -> None:
    content = validate_input(ravlt_content_payload())

    assert isinstance(content, RavltContentInput)
    assert content.instrument_code == "ravlt"
    assert content.form == "full_form"
    assert content.scores.a1 == 5
    assert content.scores.recognition_hits == 48


def test_ravlt_content_schema_rejects_invalid_scores_and_confirmation() -> None:
    with pytest.raises(ValidationError):
        validate_input(ravlt_content_payload(scores=ravlt_scores(a1=16)))
    with pytest.raises(ValidationError):
        validate_input(ravlt_content_payload(scores=ravlt_scores(r=16)))
    with pytest.raises(ValidationError):
        validate_input(ravlt_content_payload(scores=ravlt_scores(recognition_hits=51)))
    with pytest.raises(ValidationError, match="tabelas normativas"):
        validate_input(ravlt_content_payload(conversion_verified=False))


def test_persisted_content_validator_supports_all_instruments(
    synthetic_ravlt_norms: None,
) -> None:
    vineland = stored_content()
    rias = rias_stored_content()
    ravlt = ravlt_stored_content()

    assert isinstance(vineland, VinelandAssessmentContent)
    assert isinstance(rias, Rias2AssessmentContent)
    assert isinstance(ravlt, RavltAssessmentContent)
    assert validate_persisted_content(ravlt.model_dump()) == ravlt


def test_persisted_ravlt_content_backfills_indicator_metadata(
    synthetic_ravlt_norms: None,
) -> None:
    content = ravlt_stored_content().model_dump()
    for item in content["indicators"]:
        item.pop("full_name")
        item.pop("cognitive_function")

    restored = validate_persisted_content(content)

    assert isinstance(restored, RavltAssessmentContent)
    alt = next(item for item in restored.indicators if item.code == "alt")
    assert alt.full_name == "Aprendizagem ao longo das tentativas"
    assert alt.cognitive_function == "Capacidade de reter e recuperar conteúdo"


def test_ravlt_indicator_metadata_validator_ignores_invalid_shapes() -> None:
    with pytest.raises(ValidationError):
        RavltIndicatorResult.model_validate("formato inválido")
    with pytest.raises(ValidationError):
        RavltIndicatorResult.model_validate(
            {
                "label": "ALT",
                "score": 10,
                "percentile": "50",
                "classification": "Médio",
                "status": "ok",
            }
        )


@pytest.fixture
def authenticated() -> None:
    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        id=USER_ID,
        email="ana@example.com",
        full_name="Ana Souza",
        claims={"sub": str(USER_ID), "email": "ana@example.com"},
    )
    app.dependency_overrides[get_authenticated_db] = lambda: None
    app.dependency_overrides[get_supabase_admin] = lambda: object()
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        environment="test",
        supabase_url="https://test.supabase.co",
    )
    yield
    app.dependency_overrides.clear()


def test_assessment_routes(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.assessments.service.list_assessments",
        lambda *args, **kwargs: [summary()],
    )
    monkeypatch.setattr(
        "app.api.v1.routes.assessments.service.create_assessment",
        lambda *args, **kwargs: detail(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.assessments.service.get_assessment_detail",
        lambda *args, **kwargs: detail(),
    )

    base = f"/api/v1/organizations/{ORG_ID}/assessments"
    responses = [
        client.get(f"{base}?patient_id={PATIENT_ID}&limit=10"),
        client.post(
            base,
            json={"patient_id": str(PATIENT_ID), "content": content_payload()},
        ),
        client.get(f"{base}/{ASSESSMENT_ID}"),
    ]

    assert responses[0].status_code == 200
    assert responses[0].json()[0]["instrument_name"] == "Vineland-3"
    assert responses[0].json()[0]["primary_score_label"] == "ABC"
    assert responses[1].status_code == 201
    assert responses[1].json()["content"]["abc"]["standard_score"] == 84
    assert responses[2].status_code == 200


def test_assessment_routes_accept_rias2_payload(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.assessments.service.create_assessment",
        lambda *args, **kwargs: rias_detail(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.assessments.service.list_assessments",
        lambda *args, **kwargs: [rias_summary()],
    )

    base = f"/api/v1/organizations/{ORG_ID}/assessments"
    created = client.post(
        base,
        json={"patient_id": str(PATIENT_ID), "content": rias_content_payload()},
    )
    listed = client.get(base)

    assert created.status_code == 201
    assert created.json()["instrument_name"] == "RIAS-2"
    assert created.json()["primary_score_label"] == "CIX"
    assert created.json()["content"]["indexes"][0]["code"] == "cix"
    assert listed.status_code == 200
    assert listed.json()[0]["primary_score"] == 100


def test_assessment_routes_accept_ravlt_payload(
    client: TestClient,
    authenticated: None,
    synthetic_ravlt_norms: None,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.assessments.service.create_assessment",
        lambda *args, **kwargs: ravlt_detail(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.assessments.service.list_assessments",
        lambda *args, **kwargs: [ravlt_summary()],
    )

    base = f"/api/v1/organizations/{ORG_ID}/assessments"
    created = client.post(
        base,
        json={"patient_id": str(PATIENT_ID), "content": ravlt_content_payload()},
    )
    listed = client.get(base)

    assert created.status_code == 201
    assert created.json()["instrument_name"] == "RAVLT"
    assert created.json()["primary_score"] == 44
    assert created.json()["primary_score_label"] == "Total (A1-A5)"
    assert created.json()["content"]["age_band_code"] == "06-08"
    assert len(created.json()["content"]["indicators"]) == 14
    assert listed.status_code == 200
    assert listed.json()[0]["instrument_code"] == "ravlt"


def test_assessment_model_is_registered() -> None:
    assert Assessment.__tablename__ == "assessments"
