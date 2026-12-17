import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from app.core.config import Settings
from app.core.errors import ApiError
from app.modules.identity.auth import AuthUser, TokenVerifier, get_current_user
from cryptography.hazmat.primitives.asymmetric import ec

ISSUER = "https://test.supabase.co/auth/v1"


class StaticJwks:
    def __init__(self, key: object) -> None:
        self._key = key

    def get_signing_key_from_jwt(self, token: str) -> object:
        return type("SigningKey", (), {"key": self._key})()


@pytest.fixture
def settings() -> Settings:
    return Settings(
        _env_file=None,
        supabase_url="https://test.supabase.co",
        supabase_jwt_aud="authenticated",
        environment="test",
    )


@pytest.fixture
def private_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture
def verifier(settings: Settings, private_key: ec.EllipticCurvePrivateKey) -> TokenVerifier:
    token_verifier = TokenVerifier(settings)
    token_verifier._jwks = StaticJwks(private_key.public_key())  # type: ignore[assignment]
    return token_verifier


def build_token(
    private_key: ec.EllipticCurvePrivateKey,
    *,
    subject: str | None = None,
    email: str | None = "ana@example.com",
    issuer: str = ISSUER,
    audience: str = "authenticated",
    expires_in: int = 300,
    issued_in: int = 0,
    metadata: dict[str, object] | None = None,
) -> str:
    now = datetime.now(UTC)
    payload: dict[str, object] = {
        "sub": subject or str(uuid.uuid4()),
        "aud": audience,
        "iss": issuer,
        "iat": now + timedelta(seconds=issued_in),
        "exp": now + timedelta(seconds=expires_in),
        "role": "authenticated",
    }
    if email is not None:
        payload["email"] = email
    if metadata is not None:
        payload["user_metadata"] = metadata
    return jwt.encode(payload, private_key, algorithm="ES256")


def test_verify_valid_token(
    verifier: TokenVerifier, private_key: ec.EllipticCurvePrivateKey
) -> None:
    subject = str(uuid.uuid4())
    token = build_token(
        private_key,
        subject=subject,
        email="Ana@example.com",
        metadata={"full_name": "  Ana Souza  "},
    )

    user = verifier.verify(token)

    assert isinstance(user, AuthUser)
    assert str(user.id) == subject
    assert user.email == "ana@example.com"
    assert user.full_name == "Ana Souza"
    assert user.claims["aud"] == "authenticated"


def test_verify_rejects_expired_token(
    verifier: TokenVerifier, private_key: ec.EllipticCurvePrivateKey
) -> None:
    token = build_token(private_key, expires_in=-120)

    with pytest.raises(ApiError) as exc:
        verifier.verify(token)

    assert exc.value.status_code == 401
    assert exc.value.code == "unauthenticated"


def test_verify_accepts_small_clock_skew(
    verifier: TokenVerifier, private_key: ec.EllipticCurvePrivateKey
) -> None:
    token = build_token(private_key, issued_in=15)

    user = verifier.verify(token)

    assert isinstance(user, AuthUser)
    assert user.email == "ana@example.com"


@pytest.mark.parametrize(
    ("issuer", "audience"),
    [
        ("https://evil.example/auth/v1", "authenticated"),
        (ISSUER, "anon"),
    ],
)
def test_verify_rejects_wrong_issuer_or_audience(
    verifier: TokenVerifier,
    private_key: ec.EllipticCurvePrivateKey,
    issuer: str,
    audience: str,
) -> None:
    token = build_token(private_key, issuer=issuer, audience=audience)

    with pytest.raises(ApiError) as exc:
        verifier.verify(token)

    assert exc.value.status_code == 401


def test_verify_rejects_disallowed_algorithm(verifier: TokenVerifier) -> None:
    payload = {
        "sub": str(uuid.uuid4()),
        "email": "ana@example.com",
        "aud": "authenticated",
        "iss": ISSUER,
        "iat": datetime.now(UTC),
        "exp": datetime.now(UTC) + timedelta(minutes=5),
    }
    token = jwt.encode(payload, "x" * 32, algorithm="HS256")

    with pytest.raises(ApiError) as exc:
        verifier.verify(token)

    assert exc.value.status_code == 401


def test_verify_rejects_missing_email(
    verifier: TokenVerifier, private_key: ec.EllipticCurvePrivateKey
) -> None:
    token = build_token(private_key, email=None)

    with pytest.raises(ApiError) as exc:
        verifier.verify(token)

    assert exc.value.code == "unauthenticated"


def test_verify_rejects_non_uuid_subject(
    verifier: TokenVerifier, private_key: ec.EllipticCurvePrivateKey
) -> None:
    token = build_token(private_key, subject="not-a-uuid")

    with pytest.raises(ApiError) as exc:
        verifier.verify(token)

    assert exc.value.code == "unauthenticated"


def test_verify_requires_supabase_configuration(private_key: ec.EllipticCurvePrivateKey) -> None:
    settings = Settings(_env_file=None, supabase_url="", environment="test")
    verifier = TokenVerifier(settings)
    verifier._jwks = StaticJwks(private_key.public_key())  # type: ignore[assignment]

    with pytest.raises(ApiError) as exc:
        verifier.verify(build_token(private_key))

    assert exc.value.status_code == 503
    assert exc.value.code == "auth_unavailable"


def test_get_current_user_requires_credentials() -> None:
    with pytest.raises(ApiError) as exc:
        get_current_user(None)

    assert exc.value.status_code == 401
    assert exc.value.code == "unauthenticated"
