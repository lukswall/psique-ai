"""patients, consents, cases and the first document slice

Revision ID: 0007_patients_cases_documents
Revises: 0006_invite_discovery
Create Date: 2026-12-05

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0007_patients_cases_documents"
down_revision: str | None = "0006_invite_discovery"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

DEMO_TEMPLATE_ID = "00000000-0000-0000-0000-000000000101"


def upgrade() -> None:
    op.create_table(
        "patients",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("full_name", sa.String(length=200), nullable=False),
        sa.Column("birth_date", sa.Date(), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=True),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("status IN ('active', 'archived')", name="ck_patients_status"),
    )
    op.create_index("ix_patients_organization_id", "patients", ["organization_id"])
    op.create_index("ix_patients_org_status", "patients", ["organization_id", "status"])

    op.create_table(
        "consents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("patient_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(length=40), nullable=False),
        sa.Column("version", sa.String(length=20), nullable=False),
        sa.Column(
            "granted_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("granted_by", sa.Uuid(), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["granted_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint(
            "type IN ('document_generation')",
            name="ck_consents_type",
        ),
    )
    op.create_index("ix_consents_organization_id", "consents", ["organization_id"])
    op.create_index("ix_consents_patient_id", "consents", ["patient_id"])
    op.create_index(
        "ux_consents_active",
        "consents",
        ["patient_id", "type"],
        unique=True,
        postgresql_where=sa.text("revoked_at IS NULL"),
    )

    op.create_table(
        "cases",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("patient_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column(
            "opened_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("status IN ('open', 'closed')", name="ck_cases_status"),
        sa.CheckConstraint(
            "(status = 'closed') = (closed_at IS NOT NULL)",
            name="ck_cases_closed_at",
        ),
    )
    op.create_index("ix_cases_organization_id", "cases", ["organization_id"])
    op.create_index("ix_cases_patient_id", "cases", ["patient_id"])
    op.create_index("ix_cases_org_status", "cases", ["organization_id", "status"])

    op.create_table(
        "document_templates",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=True),
        sa.Column("code", sa.String(length=80), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("document_type", sa.String(length=40), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("template_file", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("is_system", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code", "version", name="uq_document_templates_code_version"),
        sa.CheckConstraint(
            "document_type IN ('laudo', 'relatorio', 'parecer', 'atestado', 'declaracao')",
            name="ck_document_templates_type",
        ),
        sa.CheckConstraint(
            "status IN ('active', 'archived')",
            name="ck_document_templates_status",
        ),
        sa.CheckConstraint("version > 0", name="ck_document_templates_version"),
    )
    op.create_index(
        "ix_document_templates_organization_id",
        "document_templates",
        ["organization_id"],
    )

    op.create_table(
        "documents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("case_id", sa.Uuid(), nullable=False),
        sa.Column("template_id", sa.Uuid(), nullable=False),
        sa.Column("template_version", sa.Integer(), nullable=False),
        sa.Column("document_type", sa.String(length=40), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("current_version_no", sa.Integer(), nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["case_id"], ["cases.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["template_id"],
            ["document_templates.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint(
            "status IN ('draft', 'in_review', 'approved', 'signed', 'delivered')",
            name="ck_documents_status",
        ),
        sa.CheckConstraint("current_version_no > 0", name="ck_documents_version"),
    )
    op.create_index("ix_documents_organization_id", "documents", ["organization_id"])
    op.create_index("ix_documents_case_id", "documents", ["case_id"])
    op.create_index("ix_documents_org_status", "documents", ["organization_id", "status"])

    op.create_table(
        "document_versions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("document_id", sa.Uuid(), nullable=False),
        sa.Column("version_no", sa.Integer(), nullable=False),
        sa.Column("content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["document_id"], ["documents.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "document_id",
            "version_no",
            name="uq_document_versions_document_version",
        ),
        sa.CheckConstraint("version_no > 0", name="ck_document_versions_version"),
    )
    op.create_index("ix_document_versions_document_id", "document_versions", ["document_id"])

    for table in (
        "patients",
        "consents",
        "cases",
        "document_templates",
        "documents",
        "document_versions",
    ):
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")

    op.execute(
        """
        create policy patients_select_member on patients
        for select to authenticated
        using (app.is_org_member(organization_id));
        """
    )
    op.execute(
        """
        create policy patients_insert_member on patients
        for insert to authenticated
        with check (app.is_org_member(organization_id) and created_by = auth.uid());
        """
    )
    op.execute(
        """
        create policy patients_update_member on patients
        for update to authenticated
        using (app.is_org_member(organization_id))
        with check (app.is_org_member(organization_id));
        """
    )

    op.execute(
        """
        create policy consents_select_member on consents
        for select to authenticated
        using (app.is_org_member(organization_id));
        """
    )
    op.execute(
        """
        create policy consents_insert_member on consents
        for insert to authenticated
        with check (app.is_org_member(organization_id) and granted_by = auth.uid());
        """
    )
    op.execute(
        """
        create policy consents_update_member on consents
        for update to authenticated
        using (app.is_org_member(organization_id))
        with check (app.is_org_member(organization_id));
        """
    )

    op.execute(
        """
        create policy cases_select_member on cases
        for select to authenticated
        using (app.is_org_member(organization_id));
        """
    )
    op.execute(
        """
        create policy cases_insert_member on cases
        for insert to authenticated
        with check (app.is_org_member(organization_id) and created_by = auth.uid());
        """
    )
    op.execute(
        """
        create policy cases_update_member on cases
        for update to authenticated
        using (app.is_org_member(organization_id))
        with check (app.is_org_member(organization_id));
        """
    )

    op.execute(
        """
        create policy document_templates_select_member on document_templates
        for select to authenticated
        using (organization_id is null or app.is_org_member(organization_id));
        """
    )

    op.execute(
        """
        create policy documents_select_member on documents
        for select to authenticated
        using (app.is_org_member(organization_id));
        """
    )
    op.execute(
        """
        create policy documents_insert_member on documents
        for insert to authenticated
        with check (app.is_org_member(organization_id) and created_by = auth.uid());
        """
    )
    op.execute(
        """
        create policy documents_update_member on documents
        for update to authenticated
        using (app.is_org_member(organization_id))
        with check (app.is_org_member(organization_id));
        """
    )

    op.execute(
        """
        create policy document_versions_select_member on document_versions
        for select to authenticated
        using (
          exists (
            select 1 from documents d
            where d.id = document_id and app.is_org_member(d.organization_id)
          )
        );
        """
    )
    op.execute(
        """
        create policy document_versions_insert_member on document_versions
        for insert to authenticated
        with check (
          created_by = auth.uid()
          and exists (
            select 1 from documents d
            where d.id = document_id and app.is_org_member(d.organization_id)
          )
        );
        """
    )

    op.execute(
        """
        grant select, insert, update on patients to authenticated;
        grant select, insert, update on consents to authenticated;
        grant select, insert, update on cases to authenticated;
        grant select on document_templates to authenticated;
        grant select, insert, update on documents to authenticated;
        grant select, insert on document_versions to authenticated;
        """
    )

    op.execute(
        f"""
        insert into document_templates
          (id, organization_id, code, name, document_type, version, template_file, status, is_system)
        values
          (
            '{DEMO_TEMPLATE_ID}',
            null,
            'laudo_neuropsicologico_adulto_v1',
            'Laudo neuropsicológico adulto (demonstrativo)',
            'laudo',
            1,
            'laudo_neuropsicologico_adulto_v1.docx',
            'active',
            true
          )
        on conflict (code, version) do nothing;
        """
    )


def downgrade() -> None:
    op.drop_table("document_versions")
    op.drop_table("documents")
    op.drop_table("document_templates")
    op.drop_table("cases")
    op.drop_table("consents")
    op.drop_table("patients")
