"""assessments for test corrections

Revision ID: 0008_assessments
Revises: 0007_patients_cases_documents
Create Date: 2026-12-11

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0008_assessments"
down_revision: str | None = "0007_patients_cases_documents"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "assessments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("patient_id", sa.Uuid(), nullable=False),
        sa.Column("instrument_code", sa.String(length=40), nullable=False),
        sa.Column("instrument_name", sa.String(length=120), nullable=False),
        sa.Column("form", sa.String(length=40), nullable=False),
        sa.Column("instrument_version", sa.String(length=120), nullable=False),
        sa.Column("respondent", sa.String(length=120), nullable=False),
        sa.Column("application_date", sa.Date(), nullable=False),
        sa.Column("age_at_application", sa.String(length=60), nullable=False),
        sa.Column("abc_score", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("instrument_code = 'vineland3'", name="ck_assessments_instrument"),
        sa.CheckConstraint(
            "form IN ("
            "'interview_comprehensive', 'interview_domains', "
            "'parent_caregiver_comprehensive', 'parent_caregiver_domains', "
            "'teacher_comprehensive', 'teacher_domains'"
            ")",
            name="ck_assessments_form",
        ),
        sa.CheckConstraint("status = 'completed'", name="ck_assessments_status"),
        sa.CheckConstraint("abc_score BETWEEN 20 AND 200", name="ck_assessments_abc_score"),
        sa.CheckConstraint("char_length(content_hash) = 64", name="ck_assessments_content_hash"),
    )
    op.create_index("ix_assessments_organization_id", "assessments", ["organization_id"])
    op.create_index("ix_assessments_patient_id", "assessments", ["patient_id"])
    op.create_index(
        "ix_assessments_org_patient_date",
        "assessments",
        ["organization_id", "patient_id", "application_date"],
    )

    op.execute("ALTER TABLE assessments ENABLE ROW LEVEL SECURITY")

    op.execute(
        """
        create policy assessments_select_member on assessments
        for select to authenticated
        using (app.is_org_member(organization_id));
        """
    )
    op.execute(
        """
        create policy assessments_insert_member on assessments
        for insert to authenticated
        with check (app.is_org_member(organization_id) and created_by = auth.uid());
        """
    )
    op.execute("grant select, insert on assessments to authenticated;")


def downgrade() -> None:
    op.drop_table("assessments")
