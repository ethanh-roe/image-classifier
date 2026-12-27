import io
import os

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from testcontainers.community.postgres import PostgresContainer

from app import app

client = TestClient(app)


@pytest.fixture(scope="session")
def database_url():
    """Start one throwaway PostgreSQL for the test session."""
    old_url = os.environ.get("DATABASE_URL") # To reset after test if value already set
    postgres = PostgresContainer("postgres:16", driver=None)
    postgres.start()
    try:
        url = postgres.get_connection_url()
        os.environ["DATABASE_URL"] = url
        yield url
    finally:
        postgres.stop()
        if old_url is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = old_url


def test_prediction_is_saved_to_history(database_url):
    # Arrange: a small in-memory image, as in tests/test_app.py
    buffer = io.BytesIO()
    Image.new("RGB", (224, 224), color="blue").save(buffer, format="PNG")

    response = client.post("/predict", files={"file": ("test-image.png", buffer.getvalue(), "image/png")})
    assert response.status_code == 200
    predict_top = response.json()["predictions"][0]

    history = client.get("/history")
    assert history.status_code == 200

    hist_top = history.json()["predictions"][0]
    assert hist_top["filename"] == "test-image.png"
    assert hist_top["label"] == predict_top["label"]
    assert hist_top["probability"] == pytest.approx(predict_top["probability"])
