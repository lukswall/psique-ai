"""Generate the demonstrative DOCX template used by the document renderer.

Run from apps/api:
    uv run python scripts/build_demo_template.py
"""

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, RGBColor

TEMPLATE_PATH = (
    Path(__file__).resolve().parents[1]
    / "app"
    / "modules"
    / "documents"
    / "templates"
    / "laudo_neuropsicologico_adulto_v1.docx"
)

RED = RGBColor(0xB9, 0x1C, 0x1C)
DEMO_NOTICE = "DOCUMENTO DEMONSTRATIVO — DADOS SINTÉTICOS — NÃO ASSINADO"


def _notice(paragraph) -> None:
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run(DEMO_NOTICE)
    run.bold = True
    run.font.size = Pt(8)
    run.font.color.rgb = RED


def _heading(document: Document, text: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(12)
    paragraph.paragraph_format.space_after = Pt(4)
    run = paragraph.add_run(text)
    run.bold = True
    run.font.size = Pt(12)


def _body(document: Document, text: str) -> None:
    paragraph = document.add_paragraph(text)
    paragraph.paragraph_format.space_after = Pt(6)


def main() -> None:
    document = Document()

    style = document.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)

    section = document.sections[0]
    _notice(section.header.paragraphs[0])
    _notice(section.footer.paragraphs[0])

    title = document.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_run = title.add_run("LAUDO NEUROPSICOLÓGICO")
    title_run.bold = True
    title_run.font.size = Pt(16)

    _body(document, "Paciente: {{ patient.full_name }}")
    _body(document, "Data de nascimento: {{ patient.birth_date }} ({{ patient.age }})")
    _body(
        document,
        "Profissional: {{ professional.full_name }} — CRP {{ professional.crp }}",
    )

    _heading(document, "1. Motivo/objetivo")
    _body(document, "{{ sections.motivo }}")

    _heading(document, "2. Procedimentos e instrumentos")
    _body(document, "{{ sections.procedimentos }}")

    _heading(document, "3. Resultados")
    _body(document, "{{ sections.resultados }}")

    _heading(document, "4. Interpretação")
    _body(document, "{{ sections.interpretacao }}")

    _heading(document, "5. Conclusão e considerações")
    _body(document, "{{ sections.conclusao }}")

    _body(document, "{% if sections.referencias %}")
    _heading(document, "6. Referências")
    _body(document, "{{ sections.referencias }}")
    _body(document, "{% endif %}")

    place_date = document.add_paragraph("{{ place }}, {{ date }}.")
    place_date.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    place_date.paragraph_format.space_before = Pt(18)

    document.add_paragraph("")
    document.add_paragraph("")
    signature_line = document.add_paragraph("__________________________________________")
    signature_line.alignment = WD_ALIGN_PARAGRAPH.CENTER
    signature_name = document.add_paragraph("{{ professional.full_name }}")
    signature_name.alignment = WD_ALIGN_PARAGRAPH.CENTER
    signature_crp = document.add_paragraph("CRP {{ professional.crp }}")
    signature_crp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    unsigned = document.add_paragraph("Documento demonstrativo. Não assinado.")
    unsigned.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if unsigned.runs:
        unsigned.runs[0].font.color.rgb = RED
        unsigned.runs[0].font.size = Pt(9)

    TEMPLATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    document.save(TEMPLATE_PATH)
    print(f"template written to {TEMPLATE_PATH}")


if __name__ == "__main__":
    main()
