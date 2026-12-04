from fastapi import APIRouter

from app.api.v1.routes import health, invites, me, organizations

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(me.router)
api_router.include_router(organizations.router)
api_router.include_router(invites.router)
