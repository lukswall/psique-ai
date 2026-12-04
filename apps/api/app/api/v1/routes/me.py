from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.modules.identity.schemas import MeResponse, UpdateMeRequest, UserProfile
from app.modules.identity.service import get_me, update_me

router = APIRouter(tags=["identity"])


@router.get("/me", response_model=MeResponse)
def read_me(db: DbSession, user: CurrentUser) -> MeResponse:
    return get_me(db, user)


@router.patch("/me", response_model=UserProfile)
def update_my_profile(payload: UpdateMeRequest, db: DbSession, user: CurrentUser) -> UserProfile:
    return update_me(db, user, payload)
