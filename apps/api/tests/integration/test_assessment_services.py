import uuid
from datetime import date

import pytest
from app.core.errors import ApiError
from app.modules.assessments import service as assessments_service
from app.modules.assessments.schemas import AssessmentCreate
from app.modules.patients import service as patients_service
from app.modules.patients.schemas import PatientCreate
from sqlalchemy import text
from sqlalchemy.orm import Session

from tests.integration.helpers import (
    SyntheticUser,
    as_user,
    auth_user,
    create_org,
    make_user,
    scalar,
)
from tests.synthetic_ravlt import SYNTHETIC_NORM_VERSION


def bootstrap(db: Session, user: SyntheticUser, *, name: str = "Clínica Aurora") -> uuid.UUID:
    as_user(db, user)
    slug = f"{name.lower().replace(' ', '-')}-{uuid.uuid4().hex[:6]}"
    organization_id: uuid.UUID = create_org(db, name=name, slug=slug)
    return organization_id


def create_patient(db: Session, user: SyntheticUser, organization_id: uuid.UUID) -> uuid.UUID:
    patient = patients_service.create_patient(
        db,
        auth_user(user),
        organization_id,
        PatientCreate(full_name="Paciente Sintético Beta", birth_date=date(2018, 9, 15)),
    )
    return patient.id


def subdomain(
    code: str,
    *,
    raw_score: int = 20,
    scoring_method: str = "manual",
    item_scores: list[int] | None = None,
) -> dict[str, object]:
    return {
        "code": code,
        "raw_score": raw_score,
        "v_scale": 10,
        "scoring_method": scoring_method,
        "item_scores": item_scores or [],
        "age_equivalent": None,
        "gsv": None,
    }


def assessment_payload(patient_id: uuid.UUID) -> AssessmentCreate:
    item_scores = [1, 1, 2, 2, 2, 2, 1, 0, 0, 0, 0]
    return AssessmentCreate.model_validate(
        {
            "patient_id": patient_id,
            "content": {
                "instrument_code": "vineland3",
                "form": "interview_comprehensive",
                "instrument_version": "Adaptação brasileira sintética",
                "respondent": "Responsável sintético",
                "application_date": "2026-12-10",
                "subdomains": [
                    subdomain(
                        "communication_receptive",
                        raw_score=13,
                        scoring_method="items",
                        item_scores=item_scores,
                    ),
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
                    {"code": "communication", "standard_score": 85},
                    {"code": "daily_living", "standard_score": 90},
                    {"code": "socialization", "standard_score": 80},
                ],
                "abc": {"standard_score": 84, "percentile": 14},
                "maladaptive": {"critical_items": "Nenhum item crítico sintético."},
                "interpretation": "Interpretação sintética para validar a correção.",
                "conversion_verified": True,
            },
        }
    )


def rias2_payload(patient_id: uuid.UUID) -> AssessmentCreate:
    subtests = [
        {"code": "verbal_reasoning", "raw_score": 10, "t_score": 50},
        {"code": "guess_what", "raw_score": 9, "t_score": 48},
        {"code": "odd_item_out", "raw_score": 11, "t_score": 52},
        {"code": "what_is_missing", "raw_score": 10, "t_score": 50},
    ]
    indexes = [
        {"code": "cix", "standard_score": 100, "percentile": 50},
        {"code": "vix", "standard_score": 98, "percentile": 45},
        {"code": "nix", "standard_score": 102, "percentile": 55},
    ]
    return AssessmentCreate.model_validate(
        {
            "patient_id": patient_id,
            "content": {
                "instrument_code": "rias2",
                "form": "full_battery",
                "instrument_version": "Edição licenciada sintética",
                "respondent": "Psicólogo aplicador sintético",
                "application_date": "2026-12-10",
                "subtests": subtests,
                "indexes": indexes,
                "interpretation": "Interpretação sintética do RIAS-2.",
                "conversion_verified": True,
            },
        }
    )


def ravlt_payload(patient_id: uuid.UUID) -> AssessmentCreate:
    return AssessmentCreate.model_validate(
        {
            "patient_id": patient_id,
            "content": {
                "instrument_code": "ravlt",
                "form": "full_form",
                "instrument_version": "Fixture sintética 2026",
                "respondent": "Psicólogo aplicador sintético",
                "application_date": "2026-12-10",
                # Total 17: abaixo da faixa antiga da constraint de escore principal.
                "scores": {
                    "a1": 1,
                    "a2": 2,
                    "a3": 3,
                    "a4": 4,
                    "a5": 7,
                    "b1": 2,
                    "a6": 3,
                    "a7": 4,
                    "r": 0,
                    "recognition_hits": 35,
                },
                "interpretation": "Interpretação sintética do RAVLT.",
                "conversion_verified": True,
            },
        }
    )


def test_assessment_service_creates_and_lists(db: Session) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)
    patient_id = create_patient(db, ana, organization_id)

    created = assessments_service.create_assessment(
        db,
        auth_user(ana),
        organization_id,
        assessment_payload(patient_id),
    )

    assert created.patient_id == patient_id
    assert created.instrument_name == "Vineland-3"
    assert created.content.age_at_application == "8 anos e 2 meses"
    trace = created.content.subdomains[0].scoring_trace
    assert trace is not None
    assert trace.raw_score == 13
    assert created.content_hash

    listed = assessments_service.list_assessments(
        db,
        auth_user(ana),
        organization_id,
        patient_id=patient_id,
    )
    assert [item.id for item in listed] == [created.id]

    detail = assessments_service.get_assessment_detail(
        db,
        auth_user(ana),
        organization_id,
        created.id,
    )
    assert detail.content.abc.standard_score == 84
    assert (
        scalar(
            db,
            "select action from audit_events where resource_id = :id",
            id=str(created.id),
        )
        == "assessment.created"
    )


def test_rias2_assessment_service_creates_and_lists(db: Session) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)
    patient_id = create_patient(db, ana, organization_id)

    created = assessments_service.create_assessment(
        db,
        auth_user(ana),
        organization_id,
        rias2_payload(patient_id),
    )

    assert created.patient_id == patient_id
    assert created.instrument_code == "rias2"
    assert created.instrument_name == "RIAS-2"
    assert created.primary_score == 100
    assert created.primary_score_label == "CIX"
    assert created.content.age_at_application == "8 anos e 2 meses"
    assert len(created.content.subtests) == 4
    assert len(created.content.indexes) == 3

    listed = assessments_service.list_assessments(
        db,
        auth_user(ana),
        organization_id,
        patient_id=patient_id,
    )
    assert [item.id for item in listed] == [created.id]
    assert listed[0].instrument_code == "rias2"


def test_ravlt_assessment_service_creates_and_lists(
    db: Session, synthetic_ravlt_norms: None
) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)
    patient_id = create_patient(db, ana, organization_id)

    created = assessments_service.create_assessment(
        db,
        auth_user(ana),
        organization_id,
        ravlt_payload(patient_id),
    )

    assert created.patient_id == patient_id
    assert created.instrument_code == "ravlt"
    assert created.instrument_name == "RAVLT"
    assert created.primary_score == 17
    assert created.primary_score_label == "Total (A1-A5)"
    assert created.content.age_at_application == "8 anos e 2 meses"
    assert created.content.age_band_code == "06-08"
    assert len(created.content.indicators) == 14
    assert created.content.norm_version == SYNTHETIC_NORM_VERSION

    listed = assessments_service.list_assessments(
        db,
        auth_user(ana),
        organization_id,
        patient_id=patient_id,
    )
    assert [item.id for item in listed] == [created.id]
    assert listed[0].instrument_code == "ravlt"


def test_assessment_is_isolated_by_tenant(db: Session) -> None:
    ana = make_user("ana")
    ana_org = bootstrap(db, ana, name="Clínica Ana")
    patient_id = create_patient(db, ana, ana_org)
    created = assessments_service.create_assessment(
        db,
        auth_user(ana),
        ana_org,
        assessment_payload(patient_id),
    )

    bia = make_user("bia")
    bia_org = bootstrap(db, bia, name="Clínica Bia")

    with pytest.raises(ApiError) as exc_info:
        assessments_service.get_assessment_detail(db, auth_user(bia), bia_org, created.id)
    assert exc_info.value.status_code == 404

    assert (
        db.execute(
            text("select count(*) from assessments where id = :id"),
            {"id": created.id},
        ).scalar()
        == 0
    )
