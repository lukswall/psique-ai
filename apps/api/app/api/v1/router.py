from fastapi import APIRouter

from app.api.v1.routes import (
    assessments,
    cases,
    documents,
    health,
    invites,
    me,
    organizations,
    patients,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(me.router)
api_router.include_router(organizations.router)
api_router.include_router(invites.router)
api_router.include_router(patients.router)
api_router.include_router(cases.router)
api_router.include_router(assessments.router)
api_router.include_router(documents.router)
