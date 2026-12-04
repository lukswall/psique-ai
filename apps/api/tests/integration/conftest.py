import os
from collections.abc import Generator

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session


@pytest.fixture(scope="session")
def engine() -> Generator[Engine, None, None]:
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("TEST_DATABASE_URL não configurado; testes de integração ignorados.")

    test_engine = create_engine(url, pool_pre_ping=True)
    with test_engine.connect() as connection:
        migrated = connection.execute(text("select to_regclass('public.invites')")).scalar()
    if migrated is None:
        test_engine.dispose()
        pytest.skip("Banco de teste sem migrations; rode alembic upgrade head.")

    yield test_engine
    test_engine.dispose()


@pytest.fixture
def db(engine: Engine) -> Generator[Session, None, None]:
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, expire_on_commit=False)
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()
