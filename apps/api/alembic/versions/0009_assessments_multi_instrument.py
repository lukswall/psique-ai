"""assessments for multiple instruments (Vineland-3 and RIAS-2)

Revision ID: 0009_assessments_multi
Revises: 0008_assessments
Create Date: 2026-12-15

"""

from collections.abc import Sequence

from alembic import op

revision: str = "0009_assessments_multi"
down_revision: str | None = "0008_assessments"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

VINELAND_FORMS = (
    "'interview_comprehensive', 'interview_domains', "
    "'parent_caregiver_comprehensive', 'parent_caregiver_domains', "
    "'teacher_comprehensive', 'teacher_domains'"
)


def upgrade() -> None:
    op.drop_constraint("ck_assessments_instrument", "assessments", type_="check")
    op.drop_constraint("ck_assessments_form", "assessments", type_="check")
    op.drop_constraint("ck_assessments_abc_score", "assessments", type_="check")
    op.alter_column("assessments", "abc_score", new_column_name="primary_score")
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


def downgrade() -> None:
    op.drop_constraint("ck_assessments_instrument_form", "assessments", type_="check")
    op.drop_constraint("ck_assessments_primary_score", "assessments", type_="check")
    op.alter_column("assessments", "primary_score", new_column_name="abc_score")
    op.create_check_constraint(
        "ck_assessments_abc_score",
        "assessments",
        "abc_score BETWEEN 20 AND 200",
    )
    op.create_check_constraint(
        "ck_assessments_instrument",
        "assessments",
        "instrument_code = 'vineland3'",
    )
    op.create_check_constraint(
        "ck_assessments_form",
        "assessments",
        f"form IN ({VINELAND_FORMS})",
    )
