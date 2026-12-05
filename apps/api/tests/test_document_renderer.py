import io
from datetime import date

import pytest
from app.modules.documents.renderer import (
    DEMO_NOTICE,
    build_context,
    document_type_label,
    export_filename,
    pdf_available,
    reference_code,
    render_docx,
    render_pdf,
)
from app.modules.documents.schemas import DocumentSections
from app.modules.documents.service import content_hash
from docx import Document
from pydantic import ValidationError

SYNTHETIC_CONTENT = {
    "patient": {
        "full_name": "Paciente Sintético Alfa",
        "birth_date": "1990-06-15",
    },
    "professional": {
        "full_name": "Ana Souza",
        "crp": "12345/SP",
    },
    "sections": {
        "motivo": "Motivo demonstrativo sintético.",
        "procedimentos": "Procedimentos demonstrativos sintéticos.",
        "resultados": "Resultados demonstrativos sintéticos.",
        "interpretacao": "Interpretação demonstrativa autoral.",
        "conclusao": "Conclusão demonstrativa sintética.",
        "referencias": "Referência fictícia.",
    },
    "place": "São Paulo",
    "date": "2026-12-05",
}


def _docx_text(payload: bytes) -> str:
    document = Document(io.BytesIO(payload))
    parts = [paragraph.text for paragraph in document.paragraphs]
    for section in document.sections:
        parts.extend(paragraph.text for paragraph in section.header.paragraphs)
        parts.extend(paragraph.text for paragraph in section.footer.paragraphs)
    return "\n".join(parts)


def test_build_context_formats_dates_and_age() -> None:
    context = build_context(SYNTHETIC_CONTENT)

    assert context["patient"]["birth_date"] == "15/06/1990"
    assert context["patient"]["age"] == "36 anos"
    assert context["date"] == "05/12/2026"
    assert context["demo_notice"] == DEMO_NOTICE
    assert context["professional"]["crp"] == "12345/SP"


def test_build_context_handles_single_year() -> None:
    content = {
        **SYNTHETIC_CONTENT,
        "patient": {"full_name": "Bebê Sintético", "birth_date": "2025-12-05"},
    }

    assert build_context(content)["patient"]["age"] == "1 ano"


def test_build_context_age_before_birthday() -> None:
    content = {
        **SYNTHETIC_CONTENT,
        "patient": {"full_name": "Paciente Sintético Beta", "birth_date": "1990-12-31"},
    }

    assert build_context(content)["patient"]["age"] == "35 anos"


def _fake_weasyprint(monkeypatch: pytest.MonkeyPatch) -> dict[str, str]:
    import sys
    import types

    captured: dict[str, str] = {}

    class FakeHTML:
        def __init__(self, string: str, base_url: str | None = None) -> None:
            captured["html"] = string
            captured["base_url"] = base_url or ""

        def write_pdf(self) -> bytes:
            return b"%PDF-fake"

    module = types.ModuleType("weasyprint")
    module.HTML = FakeHTML  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "weasyprint", module)
    return captured


def test_render_pdf_uses_shared_context(monkeypatch: pytest.MonkeyPatch) -> None:
    captured = _fake_weasyprint(monkeypatch)

    payload = render_pdf(SYNTHETIC_CONTENT)

    assert payload == b"%PDF-fake"
    assert "Paciente Sintético Alfa" in captured["html"]
    assert "12345/SP" in captured["html"]
    assert DEMO_NOTICE in captured["html"]


def test_render_pdf_raises_when_weasyprint_is_missing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import sys

    from app.modules.documents.renderer import PdfUnavailableError

    monkeypatch.setitem(sys.modules, "weasyprint", None)

    with pytest.raises(PdfUnavailableError):
        render_pdf(SYNTHETIC_CONTENT)


def test_pdf_available_reflects_weasyprint(monkeypatch: pytest.MonkeyPatch) -> None:
    import sys

    _fake_weasyprint(monkeypatch)
    pdf_available.cache_clear()
    assert pdf_available() is True
    pdf_available.cache_clear()

    monkeypatch.setitem(sys.modules, "weasyprint", None)
    assert pdf_available() is False
    pdf_available.cache_clear()


def test_document_sections_reject_blank_values() -> None:
    with pytest.raises(ValidationError):
        DocumentSections(
            motivo="   ",
            procedimentos="Procedimentos.",
            resultados="Resultados.",
            interpretacao="Interpretação.",
            conclusao="Conclusão.",
        )


def test_render_docx_contains_expected_text() -> None:
    payload = render_docx(SYNTHETIC_CONTENT)

    assert payload.startswith(b"PK")
    text = _docx_text(payload)
    assert DEMO_NOTICE in text
    assert "LAUDO NEUROPSICOLÓGICO" in text
    assert "Paciente Sintético Alfa" in text
    assert "15/06/1990 (36 anos)" in text
    assert "12345/SP" in text
    assert "Motivo demonstrativo sintético." in text
    assert "Referência fictícia." in text
    assert "Não assinado." in text


def test_render_docx_omits_optional_references() -> None:
    content = {
        **SYNTHETIC_CONTENT,
        "sections": {**SYNTHETIC_CONTENT["sections"], "referencias": ""},
    }

    text = _docx_text(render_docx(content))
    assert "6. Referências" not in text
    assert "Referência fictícia." not in text


def test_render_pdf_golden() -> None:
    if not pdf_available():
        pytest.skip("WeasyPrint indisponível neste ambiente; PDF é validado no CI Linux.")

    from pypdf import PdfReader

    payload = render_pdf(SYNTHETIC_CONTENT)
    assert payload.startswith(b"%PDF")

    text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(payload)).pages)
    assert "DOCUMENTO DEMONSTRATIVO" in text
    assert "Paciente Sintético Alfa" in text
    assert "12345/SP" in text
    assert "Motivo demonstrativo" in text


def test_content_hash_is_canonical() -> None:
    reordered = {
        "date": SYNTHETIC_CONTENT["date"],
        "place": SYNTHETIC_CONTENT["place"],
        "sections": SYNTHETIC_CONTENT["sections"],
        "professional": SYNTHETIC_CONTENT["professional"],
        "patient": SYNTHETIC_CONTENT["patient"],
    }

    assert content_hash(SYNTHETIC_CONTENT) == content_hash(reordered)
    assert len(content_hash(SYNTHETIC_CONTENT)) == 64
    assert content_hash(SYNTHETIC_CONTENT) != content_hash(
        {**SYNTHETIC_CONTENT, "place": "Campinas"}
    )


def test_reference_code_and_filename_do_not_leak_patient_name() -> None:
    document_id = "12345678-90ab-cdef-1234-567890abcdef"

    assert reference_code("laudo", document_id) == "LAU-12345678"
    assert reference_code("unknown", document_id) == "DOC-12345678"
    assert export_filename("laudo", document_id, "pdf") == "laudo-12345678.pdf"
    assert document_type_label("laudo") == "Laudo"
    assert document_type_label("outro") == "Documento"
    assert "Paciente" not in export_filename("laudo", document_id, "docx")


def test_document_date_validation() -> None:
    from app.modules.documents.schemas import DocumentContentInput

    sections = DocumentSections(**SYNTHETIC_CONTENT["sections"])

    with pytest.raises(ValidationError):
        DocumentContentInput(sections=sections, place="São Paulo", date=date(2099, 1, 1))

    with pytest.raises(ValidationError):
        DocumentContentInput(sections=sections, place="São Paulo", date=date(1999, 12, 31))

    valid = DocumentContentInput(sections=sections, place="São Paulo", date=date(2026, 12, 5))
    assert valid.date == date(2026, 12, 5)
