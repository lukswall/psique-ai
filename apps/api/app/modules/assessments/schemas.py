from datetime import date as date_type
from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, TypeAdapter, field_validator, model_validator

from app.modules.assessments.constants import (
    DOMAIN_LEVEL_FORMS,
    INTERVIEW_COMPREHENSIVE,
    OPTIONAL_DOMAIN_CODES,
    OPTIONAL_SUBDOMAIN_CODES,
    RAVLT_INDICATOR_COGNITIVE_FUNCTIONS,
    RAVLT_INDICATOR_FULL_NAMES,
    REQUIRED_DOMAIN_CODES,
    REQUIRED_SUBDOMAIN_CODES,
    RIAS2_MEMORY_INDEX_CODES,
    RIAS2_MEMORY_SUBTEST_CODES,
    RIAS2_REQUIRED_INDEX_CODES,
    RIAS2_REQUIRED_SUBTEST_CODES,
    RIAS2_SPEEDED_INDEX_CODES,
    RIAS2_SPEEDED_SUBTEST_CODES,
)

VinelandForm = Literal[
    "interview_comprehensive",
    "interview_domains",
    "parent_caregiver_comprehensive",
    "parent_caregiver_domains",
    "teacher_comprehensive",
    "teacher_domains",
]

Rias2Form = Literal["full_battery"]

RavltForm = Literal["full_form"]

SubdomainCode = Literal[
    "communication_receptive",
    "communication_expressive",
    "communication_written",
    "daily_living_personal",
    "daily_living_domestic",
    "daily_living_community",
    "socialization_interpersonal",
    "socialization_play_leisure",
    "socialization_coping",
    "motor_gross",
    "motor_fine",
]

DomainCode = Literal["communication", "daily_living", "socialization", "motor"]

Rias2SubtestCode = Literal[
    "verbal_reasoning",
    "guess_what",
    "odd_item_out",
    "what_is_missing",
    "verbal_memory",
    "nonverbal_memory",
    "speeded_processing_verbal",
    "speeded_processing_nonverbal",
]

Rias2IndexCode = Literal["cix", "vix", "nix", "cmx", "spi"]

RavltIndicatorCode = Literal[
    "a1",
    "a2",
    "a3",
    "a4",
    "a5",
    "b1",
    "a6",
    "a7",
    "r",
    "total",
    "alt",
    "ve",
    "ip",
    "ir",
]


def _validate_application_date(value: date_type) -> date_type:
    if value > date_type.today():
        raise ValueError("Data da aplicação não pode estar no futuro.")
    if value < date_type(2000, 1, 1):
        raise ValueError("Data da aplicação inválida.")
    return value


class ScoringTrace(BaseModel):
    basal_start: int
    basal_end: int
    ceiling_start: int
    ceiling_end: int
    raw_score: int


class SubdomainScoreInput(BaseModel):
    code: SubdomainCode
    raw_score: int = Field(ge=0, le=999)
    v_scale: int = Field(ge=1, le=99)
    scoring_method: Literal["manual", "items"] = "manual"
    item_scores: list[int] = Field(default_factory=list, max_length=200)
    age_equivalent: str | None = Field(default=None, max_length=40)
    gsv: int | None = Field(default=None, ge=0, le=999)

    @field_validator("item_scores")
    @classmethod
    def validate_item_scores(cls, value: list[int]) -> list[int]:
        if any(item not in (0, 1, 2) for item in value):
            raise ValueError("As pontuações dos itens devem ser 0, 1 ou 2.")
        return value

    @field_validator("age_equivalent")
    @classmethod
    def strip_age_equivalent(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None

    @model_validator(mode="after")
    def validate_scoring_method(self) -> "SubdomainScoreInput":
        if self.scoring_method == "items" and not self.item_scores:
            raise ValueError("Informe as pontuações dos itens para calcular o escore bruto.")
        if self.scoring_method == "manual" and self.item_scores:
            raise ValueError("Remova as pontuações dos itens ao informar o escore bruto manual.")
        return self


class SubdomainScoreResult(SubdomainScoreInput):
    scoring_trace: ScoringTrace | None = None


class StandardScoreInput(BaseModel):
    standard_score: int = Field(ge=20, le=200)
    percentile: float | None = Field(default=None, ge=0, le=100)
    ci_level: int | None = Field(default=None, ge=1, le=99)
    ci_lower: int | None = Field(default=None, ge=0, le=250)
    ci_upper: int | None = Field(default=None, ge=0, le=250)

    @model_validator(mode="after")
    def validate_confidence_interval(self) -> "StandardScoreInput":
        if (self.ci_lower is None) != (self.ci_upper is None):
            raise ValueError("Informe os dois limites do intervalo de confiança.")
        if self.ci_lower is not None and self.ci_upper is not None:
            if self.ci_lower > self.ci_upper:
                raise ValueError("O limite inferior não pode ser maior que o superior.")
            if not self.ci_lower <= self.standard_score <= self.ci_upper:
                raise ValueError("O intervalo de confiança deve conter o escore padronizado.")
        return self


class DomainScoreInput(StandardScoreInput):
    code: DomainCode


class ABCScoreInput(StandardScoreInput):
    pass


class MaladaptiveInput(BaseModel):
    internalizing_v: int | None = Field(default=None, ge=1, le=99)
    externalizing_v: int | None = Field(default=None, ge=1, le=99)
    critical_items: str = Field(default="", max_length=20_000)

    @field_validator("critical_items")
    @classmethod
    def strip_critical_items(cls, value: str) -> str:
        return value.strip()


class Rias2SubtestScoreInput(BaseModel):
    code: Rias2SubtestCode
    raw_score: int = Field(ge=0, le=999)
    t_score: int = Field(ge=1, le=99)


class Rias2IndexScoreInput(StandardScoreInput):
    code: Rias2IndexCode


class AssessmentContentBaseInput(BaseModel):
    instrument_version: str = Field(min_length=2, max_length=120)
    respondent: str = Field(min_length=2, max_length=120)
    application_date: date_type
    interpretation: str = Field(default="", max_length=20_000)
    conversion_verified: bool

    @field_validator("instrument_version", "respondent")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Informe ao menos dois caracteres.")
        return stripped

    @field_validator("application_date")
    @classmethod
    def validate_application_date(cls, value: date_type) -> date_type:
        return _validate_application_date(value)

    @field_validator("interpretation")
    @classmethod
    def strip_interpretation(cls, value: str) -> str:
        return value.strip()


class VinelandContentInput(AssessmentContentBaseInput):
    instrument_code: Literal["vineland3"]
    form: VinelandForm
    subdomains: list[SubdomainScoreInput] = Field(default_factory=list, max_length=11)
    domains: list[DomainScoreInput] = Field(min_length=3, max_length=4)
    abc: ABCScoreInput
    maladaptive: MaladaptiveInput = Field(default_factory=MaladaptiveInput)

    @model_validator(mode="after")
    def validate_structure(self) -> "VinelandContentInput":
        domain_codes = [item.code for item in self.domains]
        if len(set(domain_codes)) != len(domain_codes):
            raise ValueError("Domínio repetido na correção.")
        missing_domains = REQUIRED_DOMAIN_CODES - set(domain_codes)
        if missing_domains:
            raise ValueError("Informe todos os domínios obrigatórios.")
        unexpected_domains = set(domain_codes) - REQUIRED_DOMAIN_CODES - set(OPTIONAL_DOMAIN_CODES)
        if unexpected_domains:
            raise ValueError("Domínio não reconhecido.")

        if self.form in DOMAIN_LEVEL_FORMS:
            if self.subdomains:
                raise ValueError("Formulários de domínios não produzem escores por subdomínio.")
        else:
            subdomain_codes = [item.code for item in self.subdomains]
            if len(set(subdomain_codes)) != len(subdomain_codes):
                raise ValueError("Subdomínio repetido na correção.")
            missing_subdomains = REQUIRED_SUBDOMAIN_CODES - set(subdomain_codes)
            if missing_subdomains:
                raise ValueError("Informe todos os subdomínios obrigatórios.")
            unexpected_subdomains = (
                set(subdomain_codes) - REQUIRED_SUBDOMAIN_CODES - set(OPTIONAL_SUBDOMAIN_CODES)
            )
            if unexpected_subdomains:
                raise ValueError("Subdomínio não reconhecido.")

            motor_subdomains = set(subdomain_codes) & set(OPTIONAL_SUBDOMAIN_CODES)
            has_motor_domain = "motor" in domain_codes
            if motor_subdomains and not has_motor_domain:
                raise ValueError(
                    "Inclua o domínio de habilidades motoras quando informar seus escores."
                )
            if has_motor_domain and motor_subdomains != set(OPTIONAL_SUBDOMAIN_CODES):
                raise ValueError("Informe os dois subdomínios motores ou remova o domínio motor.")

            if self.form != INTERVIEW_COMPREHENSIVE and any(
                item.scoring_method == "items" for item in self.subdomains
            ):
                raise ValueError(
                    "O cálculo automático por itens está disponível apenas para a "
                    "entrevista abrangente."
                )

        if not self.conversion_verified:
            raise ValueError("Confirme a conferência das conversões nas tabelas oficiais.")
        return self


class Rias2ContentInput(AssessmentContentBaseInput):
    instrument_code: Literal["rias2"]
    form: Rias2Form
    subtests: list[Rias2SubtestScoreInput] = Field(min_length=4, max_length=8)
    indexes: list[Rias2IndexScoreInput] = Field(min_length=3, max_length=5)

    @model_validator(mode="after")
    def validate_structure(self) -> "Rias2ContentInput":
        subtest_codes = [item.code for item in self.subtests]
        if len(set(subtest_codes)) != len(subtest_codes):
            raise ValueError("Subteste repetido na correção.")
        missing_subtests = RIAS2_REQUIRED_SUBTEST_CODES - set(subtest_codes)
        if missing_subtests:
            raise ValueError("Informe os quatro subtestes de raciocínio obrigatórios.")

        memory_subtests = set(subtest_codes) & RIAS2_MEMORY_SUBTEST_CODES
        if memory_subtests and memory_subtests != set(RIAS2_MEMORY_SUBTEST_CODES):
            raise ValueError("Informe os dois subtestes de memória ou remova ambos.")
        speeded_subtests = set(subtest_codes) & RIAS2_SPEEDED_SUBTEST_CODES
        if speeded_subtests and speeded_subtests != set(RIAS2_SPEEDED_SUBTEST_CODES):
            raise ValueError("Informe os dois subtestes de processamento rápido ou remova ambos.")

        index_codes = [item.code for item in self.indexes]
        if len(set(index_codes)) != len(index_codes):
            raise ValueError("Índice repetido na correção.")
        missing_indexes = RIAS2_REQUIRED_INDEX_CODES - set(index_codes)
        if missing_indexes:
            raise ValueError("Informe os índices CIX, VIX e NIX.")

        has_memory_index = bool(set(index_codes) & RIAS2_MEMORY_INDEX_CODES)
        if bool(memory_subtests) != has_memory_index:
            raise ValueError(
                "Informe o índice CMX exatamente quando os subtestes de memória forem incluídos."
            )
        has_speeded_index = bool(set(index_codes) & RIAS2_SPEEDED_INDEX_CODES)
        if bool(speeded_subtests) != has_speeded_index:
            raise ValueError(
                "Informe o índice SPI exatamente quando os subtestes de processamento "
                "rápido forem incluídos."
            )

        if not self.conversion_verified:
            raise ValueError("Confirme a conferência das conversões nas tabelas oficiais.")
        return self


class RavltScoresInput(BaseModel):
    a1: int = Field(ge=0, le=15)
    a2: int = Field(ge=0, le=15)
    a3: int = Field(ge=0, le=15)
    a4: int = Field(ge=0, le=15)
    a5: int = Field(ge=0, le=15)
    b1: int = Field(ge=0, le=15)
    a6: int = Field(ge=0, le=15)
    a7: int = Field(ge=0, le=15)
    r: int = Field(ge=-50, le=15)
    recognition_hits: int | None = Field(default=None, ge=0, le=50)


class RavltContentInput(AssessmentContentBaseInput):
    instrument_code: Literal["ravlt"]
    form: RavltForm
    scores: RavltScoresInput

    @model_validator(mode="after")
    def validate_structure(self) -> "RavltContentInput":
        if not self.conversion_verified:
            raise ValueError("Confirme a conferência das tabelas normativas licenciadas.")
        return self


VinelandAssessmentContentInput = VinelandContentInput
Rias2AssessmentContentInput = Rias2ContentInput
RavltAssessmentContentInput = RavltContentInput

AssessmentContentInputValue = VinelandContentInput | Rias2ContentInput | RavltContentInput
AssessmentContentInput = Annotated[
    AssessmentContentInputValue, Field(discriminator="instrument_code")
]
assessment_content_input_adapter: TypeAdapter[AssessmentContentInputValue] = TypeAdapter(
    AssessmentContentInput
)


class VinelandAssessmentContent(VinelandContentInput):
    # list é invariante no mypy; o estreitamento para o resultado com trace é intencional.
    subdomains: list[SubdomainScoreResult] = Field(  # type: ignore[assignment]
        default_factory=list, max_length=11
    )
    age_at_application: str
    age_years: int
    age_in_months: int


class Rias2AssessmentContent(Rias2ContentInput):
    age_at_application: str
    age_years: int
    age_in_months: int


class RavltIndicatorResult(BaseModel):
    code: RavltIndicatorCode
    label: str
    full_name: str | None = None
    cognitive_function: str | None = None
    score: int | float | None
    percentile: str | None
    classification: str | None
    status: Literal["ok", "not_calculable", "norm_unavailable"]
    note: str | None = None

    @model_validator(mode="before")
    @classmethod
    def fill_descriptive_metadata(cls, data: Any) -> Any:
        # Correções salvas antes destes campos recebem os rótulos da planilha na leitura.
        if not isinstance(data, dict):
            return data
        code = data.get("code")
        if not isinstance(code, str):
            return data
        enriched = dict(data)
        if not enriched.get("full_name"):
            enriched["full_name"] = RAVLT_INDICATOR_FULL_NAMES.get(code)
        if not enriched.get("cognitive_function"):
            enriched["cognitive_function"] = RAVLT_INDICATOR_COGNITIVE_FUNCTIONS.get(code)
        return enriched


class RavltChartPointResult(BaseModel):
    code: RavltIndicatorCode
    label: str
    expected: float | None
    minimum: float | None


class RavltChartReference(BaseModel):
    points: list[RavltChartPointResult]
    note: str


class RavltAssessmentContent(RavltContentInput):
    age_at_application: str
    age_years: int
    age_in_months: int
    age_band_code: str
    age_band_label: str
    norm_version: str
    norm_source: str
    norms_checksum: str
    indicators: list[RavltIndicatorResult]
    chart: RavltChartReference
    warnings: list[str] = Field(default_factory=list)


AssessmentContentValue = VinelandAssessmentContent | Rias2AssessmentContent | RavltAssessmentContent
AssessmentContent = Annotated[AssessmentContentValue, Field(discriminator="instrument_code")]
assessment_content_adapter: TypeAdapter[AssessmentContentValue] = TypeAdapter(AssessmentContent)


class AssessmentCreate(BaseModel):
    patient_id: UUID
    content: AssessmentContentInput


class AssessmentSummaryResponse(BaseModel):
    id: UUID
    patient_id: UUID
    patient_name: str
    instrument_code: str
    instrument_name: str
    form: str
    application_date: date_type
    age_at_application: str
    primary_score: int
    primary_score_label: str
    created_at: datetime


class AssessmentDetailResponse(AssessmentSummaryResponse):
    instrument_version: str
    respondent: str
    content: AssessmentContent
    content_hash: str


def validate_persisted_content(data: dict[str, Any]) -> AssessmentContentValue:
    return assessment_content_adapter.validate_python(data)
