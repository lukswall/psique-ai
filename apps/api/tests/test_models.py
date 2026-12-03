from app.db.models import AuditEvent, Membership, Organization, User
from app.db.session import get_db


def test_models_are_registered() -> None:
    assert Organization.__tablename__ == "organizations"
    assert User.__tablename__ == "users"
    assert Membership.__tablename__ == "memberships"
    assert AuditEvent.__tablename__ == "audit_events"


def test_get_db_is_a_generator() -> None:
    generator = get_db()

    assert hasattr(generator, "__next__")
    generator.close()
