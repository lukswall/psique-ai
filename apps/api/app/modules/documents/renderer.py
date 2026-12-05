import io
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any
from uuid import UUID

from jinja2 import Environment, FileSystemLoader, select_autoescape

TEMPLATES_DIR = Path(__file__).parent / "templates"
DOCX_TEMPLATE = TEMPLATES_DIR / "laudo_neuropsicologico_adulto_v1.docx"
HTML_TEMPLATE = TEMPLATES_DIR / "laudo_neuropsicologico_adulto_v1.html"

DOCUMENT_TYPE_LABELS = {
    "laudo": "Laudo",
    "relatorio": "Relatório",
    "parecer": "Parecer",
    "atestado": "Atestado",
    "declaracao": "Declaração",
}

DOCUMENT_TYPE_PREFIXES = {
    "laudo": "LAU",
    "relatorio": "REL",
    "parecer": "PAR",
    "atestado": "ATE",
    "declaracao": "DEC",
}

MEDIA_TYPES = {
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pdf": "application/pdf",
}

DEMO_NOTICE = "DOCUMENTO DEMONSTRATIVO — DADOS SINTÉTICOS — NÃO ASSINADO"


class PdfUnavailableError(RuntimeError):
    """Raised when WeasyPrint system libraries are unavailable."""


def document_type_label(document_type: str) -> str:
    return DOCUMENT_TYPE_LABELS.get(document_type, "Documento")


def reference_code(document_type: str, document_id: UUID) -> str:
    prefix = DOCUMENT_TYPE_PREFIXES.get(document_type, "DOC")
    return f"{prefix}-{str(document_id)[:8].upper()}"


def export_filename(document_type: str, document_id: UUID, fmt: str) -> str:
    return f"{document_type}-{str(document_id)[:8]}.{fmt}"


def _format_date(value: date) -> str:
    return value.strftime("%d/%m/%Y")


def _age_label(birth_date: date, reference_date: date) -> str:
    age = reference_date.year - birth_date.year
    if (reference_date.month, reference_date.day) < (birth_date.month, birth_date.day):
        age -= 1
    return f"{age} ano" if age == 1 else f"{age} anos"


def build_context(content: dict[str, Any]) -> dict[str, Any]:
    patient = content["patient"]
    professional = content["professional"]
    sections = content["sections"]
    birth_date = date.fromisoformat(str(patient["birth_date"]))
    document_date = date.fromisoformat(str(content["date"]))
    return {
        "patient": {
            "full_name": patient["full_name"],
            "birth_date": _format_date(birth_date),
            "age": _age_label(birth_date, document_date),
        },
        "professional": {
            "full_name": professional["full_name"],
            "crp": professional["crp"],
        },
        "sections": sections,
        "place": content["place"],
        "date": _format_date(document_date),
        "demo_notice": DEMO_NOTICE,
    }


def render_docx(content: dict[str, Any]) -> bytes:
    from docxtpl import DocxTemplate  # type: ignore[import-untyped]

    document = DocxTemplate(str(DOCX_TEMPLATE))
    document.render(build_context(content))
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def render_pdf(content: dict[str, Any]) -> bytes:
    try:
        from weasyprint import HTML  # type: ignore[import-untyped]
    except (ImportError, OSError) as exc:
        raise PdfUnavailableError("WeasyPrint não está disponível neste ambiente.") from exc

    environment = Environment(
        loader=FileSystemLoader(str(TEMPLATES_DIR)),
        autoescape=select_autoescape(enabled_extensions=("html",), default=True),
    )
    template = environment.get_template(HTML_TEMPLATE.name)
    html = template.render(**build_context(content))
    pdf: bytes = HTML(string=html, base_url=str(TEMPLATES_DIR)).write_pdf()
    return pdf


@lru_cache(maxsize=1)
def pdf_available() -> bool:
    try:
        from weasyprint import HTML
    except (ImportError, OSError):
        return False
    try:
        HTML(string="<p>ok</p>").write_pdf()
    except Exception:
        return False
    return True
