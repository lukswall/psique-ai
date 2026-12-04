import json
from collections.abc import Generator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.modules.identity.auth import AuthUser, get_current_user

settings = get_settings()

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_authenticated_db(
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        db.execute(text("set local role authenticated"))
        db.execute(
            text("select set_config('request.jwt.claims', :claims, true)"),
            {"claims": json.dumps(user.claims, separators=(",", ":"))},
        )
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
