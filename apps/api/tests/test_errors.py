import uuid

import pytest
from app.core.errors import ApiError
from app.db.session import get_authenticated_db
from app.main import app
from app.modules.identity.auth import AuthUser, get_current_user
from fastapi.testclient import TestClient


def fake_user() -> AuthUser:
    return AuthUser(
        id=uuid.uuid4(),
        email="ana@example.com",
        full_name="Ana",
        claims={},
    )


def override_dependencies() -> None:
    app.dependency_overrides[get_current_user] = fake_user
    app.dependency_overrides[get_authenticated_db] = lambda: None


def clear_dependencies() -> None:
    app.dependency_overrides.clear()


def test_unauthenticated_request_uses_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/me")

    assert response.status_code == 401
    body = response.json()
    assert body["error"]["code"] == "unauthenticated"
    assert body["error"]["message"] == "Autenticação necessária."
    assert body["error"]["request_id"] == response.headers["X-Request-ID"]


def test_request_id_is_echoed(client: TestClient) -> None:
    response = client.get("/api/v1/me", headers={"X-Request-ID": "abc123"})

    assert response.headers["X-Request-ID"] == "abc123"
    assert response.json()["error"]["request_id"] == "abc123"


def test_unknown_route_uses_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/does-not-exist")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_method_not_allowed_uses_error_envelope(client: TestClient) -> None:
    response = client.post("/health")

    assert response.status_code == 405
    assert response.json()["error"]["code"] == "method_not_allowed"


def test_validation_error_uses_error_envelope(client: TestClient) -> None:
    override_dependencies()
    try:
        response = client.post("/api/v1/organizations", json={"name": "A"})
    finally:
        clear_dependencies()

    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "validation_error"
    fields = {item["field"] for item in body["error"]["details"]}
    assert {"name", "crp_number", "crp_uf"}.issubset(fields)


def test_api_error_handler(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    def raise_forbidden(*args: object, **kwargs: object) -> None:
        raise ApiError(403, "forbidden", "Apenas administradores.")

    monkeypatch.setattr("app.api.v1.routes.me.get_me", raise_forbidden)
    override_dependencies()
    try:
        response = client.get("/api/v1/me")
    finally:
        clear_dependencies()

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"
    assert response.json()["error"]["message"] == "Apenas administradores."


def test_unhandled_error_returns_internal_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def raise_unexpected(*args: object, **kwargs: object) -> None:
        raise RuntimeError("boom")

    monkeypatch.setattr("app.api.v1.routes.me.get_me", raise_unexpected)
    override_dependencies()
    try:
        with TestClient(app, raise_server_exceptions=False) as client:
            response = client.get("/api/v1/me")
    finally:
        clear_dependencies()

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
