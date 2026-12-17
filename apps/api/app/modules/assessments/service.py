import hashlib
import json
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.assessments.constants import (
    INSTRUMENT_NAMES,
    PRIMARY_SCORE_LABELS,
    RAVLT_CHART_NOTE,
)
from app.modules.assessments.models import Assessment
from app.modules.assessments.schemas import (
    AssessmentContentInputValue,
    AssessmentContentValue,
    AssessmentCreate,
    AssessmentDetailResponse,
    AssessmentSummaryResponse,
    RavltAssessmentContent,
    RavltContentInput,
    Rias2AssessmentContent,
    Rias2ContentInput,
    ScoringTrace,
    SubdomainScoreResult,
    VinelandAssessmentContent,
    VinelandContentInput,
    validate_persisted_content,
)
from app.modules.assessments.scoring import (
    AgeAtApplication,
    RavltScores,
    RavltScoringError,
    ScoringError,
    calculate_age_at_application,
    score_interview_sequence,
    score_ravlt,
)
from app.modules.audit.service import record_event
from app.modules.identity.auth import AuthUser
from app.modules.identity.service import ensure_user
from app.modules.patients.models import Patient
from app.modules.patients.service import get_patient
from app.modules.tenancy.service import require_member


def _canonical_content(content: dict[str, Any]) -> str:
    return json.dumps(content, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def content_hash(content: dict[str, Any]) -> str:
    return hashlib.sha256(_canonical_content(content).encode("utf-8")).hexdigest()


def _build_ravlt_content(
    payload: RavltContentInput, age: AgeAtApplication
) -> RavltAssessmentContent:
    scores = RavltScores(
        a1=payload.scores.a1,
        a2=payload.scores.a2,
        a3=payload.scores.a3,
        a4=payload.scores.a4,
        a5=payload.scores.a5,
        b1=payload.scores.b1,
        a6=payload.scores.a6,
        a7=payload.scores.a7,
        r=payload.scores.r,
        recognition_hits=payload.scores.recognition_hits,
    )
    try:
        scored = score_ravlt(scores, age.years)
    except RavltScoringError as exc:
        raise ApiError(422, "invalid_scoring", str(exc)) from exc

    data = payload.model_dump()
    data["age_at_application"] = age.label
    data["age_years"] = age.years
    data["age_in_months"] = age.total_months
    data["age_band_code"] = scored.age_band_code
    data["age_band_label"] = scored.age_band_label
    data["norm_version"] = scored.norm_version
    data["norm_source"] = scored.norm_source
    data["norms_checksum"] = scored.norms_checksum
    data["indicators"] = [
        {
            "code": item.code,
            "label": item.label,
            "full_name": item.full_name,
            "cognitive_function": item.cognitive_function,
            "score": item.score,
            "percentile": item.percentile,
            "classification": item.classification,
            "status": item.status,
            "note": item.note,
        }
        for item in scored.indicators
    ]
    data["chart"] = {
        "points": [
            {
                "code": point.code,
                "label": point.label,
                "expected": point.expected,
                "minimum": point.minimum,
            }
            for point in scored.chart
        ],
        "note": RAVLT_CHART_NOTE,
    }
    data["warnings"] = list(scored.warnings)
    return RavltAssessmentContent.model_validate(data)


def _build_content(
    payload: AssessmentContentInputValue, patient: Patient
) -> AssessmentContentValue:
    try:
        age = calculate_age_at_application(patient.birth_date, payload.application_date)
    except ValueError as exc:
        raise ApiError(422, "invalid_application_date", str(exc)) from exc

    if isinstance(payload, RavltContentInput):
        return _build_ravlt_content(payload, age)

    if isinstance(payload, VinelandContentInput):
        subdomains: list[SubdomainScoreResult] = []
        for item in payload.subdomains:
            trace: ScoringTrace | None = None
            if item.scoring_method == "items":
                try:
                    computed = score_interview_sequence(item.item_scores)
                except ScoringError as exc:
                    raise ApiError(422, "invalid_scoring", str(exc)) from exc
                if computed.raw_score != item.raw_score:
                    raise ApiError(
                        422,
                        "invalid_scoring",
                        "O escore bruto informado não corresponde à sequência de itens.",
                    )
                trace = ScoringTrace(
                    basal_start=computed.basal_start,
                    basal_end=computed.basal_end,
                    ceiling_start=computed.ceiling_start,
                    ceiling_end=computed.ceiling_end,
                    raw_score=computed.raw_score,
                )

            subdomains.append(SubdomainScoreResult(**item.model_dump(), scoring_trace=trace))

        data = payload.model_dump()
        data["subdomains"] = [item.model_dump() for item in subdomains]
        data["age_at_application"] = age.label
        data["age_years"] = age.years
        data["age_in_months"] = age.total_months
        return VinelandAssessmentContent.model_validate(data)

    assert isinstance(payload, Rias2ContentInput)
    data = payload.model_dump()
    data["age_at_application"] = age.label
    data["age_years"] = age.years
    data["age_in_months"] = age.total_months
    return Rias2AssessmentContent.model_validate(data)


def _primary_score(content: AssessmentContentValue) -> int:
    if isinstance(content, RavltAssessmentContent):
        return (
            content.scores.a1
            + content.scores.a2
            + content.scores.a3
            + content.scores.a4
            + content.scores.a5
        )
    if isinstance(content, VinelandAssessmentContent):
        return content.abc.standard_score
    cix = next((item for item in content.indexes if item.code == "cix"), None)
    if cix is None:
        raise ApiError(422, "invalid_scoring", "Índice CIX não informado.")
    return cix.standard_score


def _to_summary(assessment: Assessment, patient_name: str) -> AssessmentSummaryResponse:
    return AssessmentSummaryResponse(
        id=assessment.id,
        patient_id=assessment.patient_id,
        patient_name=patient_name,
        instrument_code=assessment.instrument_code,
        instrument_name=assessment.instrument_name,
        form=assessment.form,
        application_date=assessment.application_date,
        age_at_application=assessment.age_at_application,
        primary_score=assessment.primary_score,
        primary_score_label=PRIMARY_SCORE_LABELS.get(assessment.instrument_code, "Escore"),
        created_at=assessment.created_at,
    )


def _to_detail(assessment: Assessment, patient_name: str) -> AssessmentDetailResponse:
    content_data = dict(assessment.content)
    content_data.setdefault("instrument_code", assessment.instrument_code)
    content = validate_persisted_content(content_data)
    return AssessmentDetailResponse(
        **_to_summary(assessment, patient_name).model_dump(),
        instrument_version=assessment.instrument_version,
        respondent=assessment.respondent,
        content=content,
        content_hash=assessment.content_hash,
    )


def get_assessment(
    db: Session, organization_id: UUID, assessment_id: UUID
) -> tuple[Assessment, Patient]:
    assessment = db.get(Assessment, assessment_id)
    if assessment is None or assessment.organization_id != organization_id:
        raise ApiError(404, "not_found", "Correção de teste não encontrada.")
    patient = get_patient(db, organization_id, assessment.patient_id)
    return assessment, patient


def create_assessment(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    payload: AssessmentCreate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> AssessmentDetailResponse:
    require_member(db, organization_id, auth_user.id)
    patient = get_patient(db, organization_id, payload.patient_id)
    if patient.status != "active":
        raise ApiError(409, "conflict", "Paciente arquivado não pode receber correções de teste.")
    ensure_user(db, auth_user)

    content = _build_content(payload.content, patient)
    serialized = content.model_dump(mode="json")

    assessment = Assessment(
        organization_id=organization_id,
        patient_id=patient.id,
        instrument_code=content.instrument_code,
        instrument_name=INSTRUMENT_NAMES[content.instrument_code],
        form=content.form,
        instrument_version=content.instrument_version,
        respondent=content.respondent,
        application_date=content.application_date,
        age_at_application=content.age_at_application,
        primary_score=_primary_score(content),
        status="completed",
        content=serialized,
        content_hash=content_hash(serialized),
        created_by=auth_user.id,
    )
    db.add(assessment)
    db.flush()

    record_event(
        db,
        actor_id=auth_user.id,
        action="assessment.created",
        resource_type="assessment",
        organization_id=organization_id,
        resource_id=str(assessment.id),
        metadata={
            "patient_id": str(patient.id),
            "instrument_code": assessment.instrument_code,
            "form": assessment.form,
        },
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return _to_detail(assessment, patient.full_name)


def list_assessments(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    *,
    patient_id: UUID | None = None,
    limit: int = 50,
) -> list[AssessmentSummaryResponse]:
    require_member(db, organization_id, auth_user.id)

    statement = (
        select(Assessment, Patient.full_name)
        .join(Patient, Patient.id == Assessment.patient_id)
        .where(Assessment.organization_id == organization_id)
    )
    if patient_id is not None:
        statement = statement.where(Assessment.patient_id == patient_id)

    rows = db.execute(
        statement.order_by(
            Assessment.application_date.desc(),
            Assessment.created_at.desc(),
        ).limit(limit)
    ).all()
    return [_to_summary(assessment, patient_name) for assessment, patient_name in rows]


def get_assessment_detail(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    assessment_id: UUID,
) -> AssessmentDetailResponse:
    require_member(db, organization_id, auth_user.id)
    assessment, patient = get_assessment(db, organization_id, assessment_id)
    return _to_detail(assessment, patient.full_name)
