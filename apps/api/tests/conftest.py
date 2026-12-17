from collections.abc import Generator
from pathlib import Path

import pytest
from app.main import app
from app.modules.assessments import ravlt_norms
from fastapi.testclient import TestClient

from tests.synthetic_ravlt import write_synthetic_ravlt_norms


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def synthetic_ravlt_norms(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> Generator[None, None, None]:
    path = write_synthetic_ravlt_norms(tmp_path / "ravlt_norms.json")
    monkeypatch.setattr(ravlt_norms, "DATA_FILE", path)
    ravlt_norms.load_ravlt_norms.cache_clear()
    yield
    ravlt_norms.load_ravlt_norms.cache_clear()
