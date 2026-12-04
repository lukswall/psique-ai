from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_authenticated_db
from app.modules.identity.auth import AuthUser, get_current_user
from app.modules.identity.supabase_admin import SupabaseAdminClient, get_supabase_admin

DbSession = Annotated[Session, Depends(get_authenticated_db)]
CurrentUser = Annotated[AuthUser, Depends(get_current_user)]
AdminClient = Annotated[SupabaseAdminClient, Depends(get_supabase_admin)]
AppSettings = Annotated[Settings, Depends(get_settings)]
