import uuid
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from jwt.exceptions import PyJWKClientError

from app.core.config import Settings, get_settings
from app.core.errors import ApiError

bearer_scheme = HTTPBearer(auto_error=False)

ALLOWED_ALGORITHMS = ("ES256", "RS256")
# Pequena tolerância para relógios locais atrasados em relação ao Supabase.
JWT_LEEWAY_SECONDS = 60


@dataclass(frozen=True)
class AuthUser:
    id: uuid.UUID
    email: str
    full_name: str | None
    claims: dict[str, Any]


class TokenVerifier:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._jwks = (
            PyJWKClient(
                settings.supabase_jwks_url,
                cache_keys=True,
                lifespan=300,
            )
            if settings.supabase_url
            else None
        )

    def verify(self, token: str) -> AuthUser:
        if not self._settings.supabase_url or self._jwks is None:
            raise ApiError(503, "auth_unavailable", "Autenticação não configurada.")

        try:
            signing_key = self._jwks.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=list(ALLOWED_ALGORITHMS),
                audience=self._settings.supabase_jwt_aud,
                issuer=self._settings.supabase_issuer,
                leeway=JWT_LEEWAY_SECONDS,
                options={"require": ["exp", "iat", "sub", "aud", "iss"]},
            )
        except (jwt.PyJWTError, PyJWKClientError) as exc:
            raise ApiError(401, "unauthenticated", "Token inválido ou expirado.") from exc

        subject = payload.get("sub")
        email = payload.get("email")
        if not isinstance(subject, str) or not isinstance(email, str) or not email:
            raise ApiError(401, "unauthenticated", "Token sem identidade válida.")

        try:
            user_id = uuid.UUID(subject)
        except ValueError as exc:
            raise ApiError(401, "unauthenticated", "Token sem identidade válida.") from exc

        full_name: str | None = None
        metadata = payload.get("user_metadata")
        if isinstance(metadata, dict):
            candidate = metadata.get("full_name")
            if isinstance(candidate, str) and candidate.strip():
                full_name = candidate.strip()

        return AuthUser(
            id=user_id,
            email=email.lower(),
            full_name=full_name,
            claims=payload,
        )


@lru_cache
def get_verifier() -> TokenVerifier:
    return TokenVerifier(get_settings())


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> AuthUser:
    if credentials is None or not credentials.credentials:
        raise ApiError(401, "unauthenticated", "Autenticação necessária.")
    return get_verifier().verify(credentials.credentials)
