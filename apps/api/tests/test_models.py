from app.db.models import (
    Assessment,
    AuditEvent,
    Case,
    Consent,
    Document,
    DocumentTemplate,
    DocumentVersion,
    Membership,
    Organization,
    Patient,
    User,
)
from app.db.session import get_db


def test_models_are_registered() -> None:
    assert Organization.__tablename__ == "organizations"
    assert User.__tablename__ == "users"
    assert Membership.__tablename__ == "memberships"
    assert AuditEvent.__tablename__ == "audit_events"
    assert Assessment.__tablename__ == "assessments"
    assert Patient.__tablename__ == "patients"
    assert Consent.__tablename__ == "consents"
    assert Case.__tablename__ == "cases"
    assert DocumentTemplate.__tablename__ == "document_templates"
    assert Document.__tablename__ == "documents"
    assert DocumentVersion.__tablename__ == "document_versions"


def test_get_db_is_a_generator() -> None:
    generator = get_db()

    assert hasattr(generator, "__next__")
    generator.close()
