import httpx
import pytest
from app.core.config import Settings
from app.modules.identity.supabase_admin import SupabaseAdminClient


def make_client(*, service_role_key: str = "service-role-key") -> SupabaseAdminClient:
    settings = Settings(
        _env_file=None,
        supabase_url="https://test.supabase.co",
        supabase_service_role_key=service_role_key,
        frontend_url="http://localhost:3000",
        environment="test",
    )
    return SupabaseAdminClient(settings)


def test_returns_empty_result_without_service_role_key(monkeypatch: pytest.MonkeyPatch) -> None:
    called = False

    def fake_post(*args: object, **kwargs: object) -> httpx.Response:
        nonlocal called
        called = True
        return httpx.Response(200, json={"action_link": "https://example.com/link"})

    monkeypatch.setattr("app.modules.identity.supabase_admin.httpx.post", fake_post)

    result = make_client(service_role_key="").create_invite_link("ana@example.com")

    assert result.url is None
    assert result.email_sent is False
    assert called is False


def test_returns_action_link_on_success(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, object] = {}

    def fake_post(url: str, **kwargs: object) -> httpx.Response:
        captured["url"] = url
        captured.update(kwargs)
        return httpx.Response(200, json={"action_link": "https://example.com/invite"})

    monkeypatch.setattr("app.modules.identity.supabase_admin.httpx.post", fake_post)

    result = make_client().create_invite_link("ana@example.com")

    assert result.url == "https://example.com/invite"
    assert result.email_sent is False
    assert result.existing_user is False
    assert captured["url"] == "https://test.supabase.co/auth/v1/admin/generate_link"
    headers = captured["headers"]
    assert isinstance(headers, dict)
    assert headers["apikey"] == "service-role-key"
    body = captured["json"]
    assert isinstance(body, dict)
    assert body["type"] == "invite"
    assert body["email"] == "ana@example.com"


def test_marks_existing_user_on_conflict(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.modules.identity.supabase_admin.httpx.post",
        lambda *args, **kwargs: httpx.Response(422, json={"message": "user exists"}),
    )

    result = make_client().create_invite_link("ana@example.com")

    assert result.url is None
    assert result.existing_user is True


def test_returns_empty_result_on_server_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.modules.identity.supabase_admin.httpx.post",
        lambda *args, **kwargs: httpx.Response(500, json={"message": "error"}),
    )

    result = make_client().create_invite_link("ana@example.com")

    assert result.url is None
    assert result.existing_user is False


def test_returns_empty_result_on_transport_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def raise_error(*args: object, **kwargs: object) -> httpx.Response:
        raise httpx.ConnectError("boom")

    monkeypatch.setattr("app.modules.identity.supabase_admin.httpx.post", raise_error)

    result = make_client().create_invite_link("ana@example.com")

    assert result.url is None


def test_returns_empty_result_on_invalid_json(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.modules.identity.supabase_admin.httpx.post",
        lambda *args, **kwargs: httpx.Response(200, content=b"not-json"),
    )

    result = make_client().create_invite_link("ana@example.com")

    assert result.url is None


def test_returns_empty_result_without_action_link(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.modules.identity.supabase_admin.httpx.post",
        lambda *args, **kwargs: httpx.Response(200, json={"user": {}}),
    )

    result = make_client().create_invite_link("ana@example.com")

    assert result.url is None
