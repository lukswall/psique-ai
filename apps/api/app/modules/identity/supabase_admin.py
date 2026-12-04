import logging
from dataclasses import dataclass
from functools import lru_cache

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class InviteLinkResult:
    url: str | None
    email_sent: bool
    existing_user: bool


class SupabaseAdminClient:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def create_invite_link(self, email: str) -> InviteLinkResult:
        if not self._settings.supabase_service_role_key:
            return InviteLinkResult(url=None, email_sent=False, existing_user=False)

        try:
            response = httpx.post(
                f"{self._settings.supabase_admin_url}/generate_link",
                headers={
                    "apikey": self._settings.supabase_service_role_key,
                    "Authorization": f"Bearer {self._settings.supabase_service_role_key}",
                },
                json={
                    "type": "invite",
                    "email": email,
                    "options": {"redirect_to": f"{self._settings.frontend_url}/auth/callback"},
                },
                timeout=10.0,
            )
        except httpx.HTTPError:
            logger.warning("supabase invite link request failed")
            return InviteLinkResult(url=None, email_sent=False, existing_user=False)

        if response.status_code == 422:
            return InviteLinkResult(url=None, email_sent=False, existing_user=True)
        if response.status_code >= 400:
            logger.warning("supabase invite link returned status %s", response.status_code)
            return InviteLinkResult(url=None, email_sent=False, existing_user=False)

        try:
            data = response.json()
        except ValueError:
            logger.warning("supabase invite link returned invalid json")
            return InviteLinkResult(url=None, email_sent=False, existing_user=False)

        link = data.get("action_link") if isinstance(data, dict) else None
        if not isinstance(link, str):
            return InviteLinkResult(url=None, email_sent=False, existing_user=False)
        return InviteLinkResult(url=link, email_sent=False, existing_user=False)


@lru_cache
def get_supabase_admin() -> SupabaseAdminClient:
    return SupabaseAdminClient(get_settings())
