import json
import uuid
from typing import Any

import pytest
from app.db import session as session_module
from app.modules.identity.auth import AuthUser


class FakeSession:
    def __init__(self) -> None:
        self.calls: list[tuple[str, dict[str, Any] | None]] = []
        self.committed = False
        self.rolled_back = False
        self.closed = False

    def execute(self, statement: object, params: dict[str, Any] | None = None) -> None:
        self.calls.append((str(statement), params))

    def commit(self) -> None:
        self.committed = True

    def rollback(self) -> None:
        self.rolled_back = True

    def close(self) -> None:
        self.closed = True


@pytest.fixture
def fake_session(monkeypatch: pytest.MonkeyPatch) -> FakeSession:
    session = FakeSession()
    monkeypatch.setattr(session_module, "SessionLocal", lambda: session)
    return session


def test_get_db_closes_session(fake_session: FakeSession) -> None:
    generator = session_module.get_db()

    assert next(generator) is fake_session
    with pytest.raises(StopIteration):
        next(generator)

    assert fake_session.closed is True


def test_authenticated_session_sets_role_and_claims(fake_session: FakeSession) -> None:
    user = AuthUser(
        id=uuid.uuid4(),
        email="ana@example.com",
        full_name="Ana",
        claims={"sub": "user-id", "email": "ana@example.com"},
    )

    generator = session_module.get_authenticated_db(user)
    assert next(generator) is fake_session

    statements = [statement for statement, _ in fake_session.calls]
    assert any("set local role authenticated" in statement for statement in statements)
    claims_call = next(
        params for statement, params in fake_session.calls if "request.jwt.claims" in statement
    )
    assert claims_call is not None
    assert json.loads(claims_call["claims"])["sub"] == "user-id"

    with pytest.raises(StopIteration):
        next(generator)

    assert fake_session.committed is True
    assert fake_session.closed is True


def test_authenticated_session_rolls_back_on_error(fake_session: FakeSession) -> None:
    user = AuthUser(
        id=uuid.uuid4(),
        email="ana@example.com",
        full_name=None,
        claims={"sub": "user-id"},
    )
    generator = session_module.get_authenticated_db(user)
    next(generator)

    with pytest.raises(RuntimeError, match="boom"):
        generator.throw(RuntimeError("boom"))

    assert fake_session.rolled_back is True
    assert fake_session.closed is True
