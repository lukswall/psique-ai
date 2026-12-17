"""assessments for RAVLT correction

Revision ID: 0010_ravlt
Revises: 0009_assessments_multi
Create Date: 2026-12-15

"""

from collections.abc import Sequence

from alembic import op

revision: str = "0010_ravlt"
down_revision: str | None = "0009_assessments_multi"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

VINELAND_FORMS = (
    "'interview_comprehensive', 'interview_domains', "
    "'parent_caregiver_comprehensive', 'parent_caregiver_domains', "
    "'teacher_comprehensive', 'teacher_domains'"
)


def upgrade() -> None:
    op.drop_constraint("ck_assessments_primary_score", "assessments", type_="check")
    op.drop_constraint("ck_assessments_instrument_form", "assessments", type_="check")
    op.create_check_constraint(
        "ck_assessments_primary_score",
        "assessments",
        "(instrument_code = 'ravlt' AND primary_score BETWEEN 0 AND 75) "
        "OR (instrument_code IN ('vineland3', 'rias2') "
        "AND primary_score BETWEEN 20 AND 200)",
    )
    op.create_check_constraint(
        "ck_assessments_instrument_form",
        "assessments",
        f"(instrument_code = 'vineland3' AND form IN ({VINELAND_FORMS})) "
        "OR (instrument_code = 'rias2' AND form = 'full_battery') "
        "OR (instrument_code = 'ravlt' AND form = 'full_form')",
    )


def downgrade() -> None:
    op.drop_constraint("ck_assessments_instrument_form", "assessments", type_="check")
    op.drop_constraint("ck_assessments_primary_score", "assessments", type_="check")
    op.create_check_constraint(
        "ck_assessments_primary_score",
        "assessments",
        "primary_score BETWEEN 20 AND 200",
    )
    op.create_check_constraint(
        "ck_assessments_instrument_form",
        "assessments",
        f"(instrument_code = 'vineland3' AND form IN ({VINELAND_FORMS})) "
        "OR (instrument_code = 'rias2' AND form = 'full_battery')",
    )
