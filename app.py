import io
import os

import torch
from pathlib import Path
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from PIL import Image
from torchvision.models import MobileNet_V3_Small_Weights, mobilenet_v3_small


app = FastAPI(title="Image Classifier : v1")
BASE_DIR = Path(__file__).resolve().parent
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")

# Load a small pretrained model once at startup (weights download on first run)
weights = MobileNet_V3_Small_Weights.DEFAULT
model = mobilenet_v3_small(weights=weights)
model.eval()
preprocess = weights.transforms()
labels = weights.meta["categories"]


def get_database_url():
    return os.getenv("DATABASE_URL") or ""


def save_prediction(filename: str | None, label: str, probability: float) -> None:
    url = get_database_url() # Get url once at start of function to avoid mismatch
    
    if not url:
        return
    import psycopg

    with psycopg.connect(url) as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS predictions ("
            " id SERIAL PRIMARY KEY, filename TEXT, label TEXT,"
            " probability REAL, created_at TIMESTAMPTZ DEFAULT now())"
        )
        conn.execute(
            "INSERT INTO predictions (filename, label, probability) VALUES (%s, %s, %s)",
            (filename, label, probability),
        )


@app.get("/health")
def health():
    return {"status": "ok", "torch": torch.__version__, "database": bool(get_database_url())}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    try:
        image = Image.open(io.BytesIO(await file.read())).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Upload a JPEG or PNG image")
    batch = preprocess(image).unsqueeze(0)
    with torch.no_grad():
        probs = model(batch).softmax(dim=1)[0]
    top = probs.topk(3)
    predictions = [
        {"label": labels[i], "probability": round(p.item(), 4)}
        for p, i in zip(top.values, top.indices)
    ]
    save_prediction(file.filename, predictions[0]["label"], predictions[0]["probability"])
    return {"filename": file.filename, "predictions": predictions}


@app.get("/history")
def history():
    url = get_database_url() # Get url once at start of function to avoid mismatch

    if not url:
        return {"detail": "No database configured", "predictions": []}
    import psycopg

    with psycopg.connect(url) as conn:
        rows = conn.execute(
            "SELECT filename, label, probability, created_at FROM predictions"
            " ORDER BY id DESC LIMIT 20"
        ).fetchall()
    return {
        "predictions": [
            {"filename": f, "label": l, "probability": p, "created_at": c.isoformat()}
            for f, l, p, c in rows
        ]
    }


@app.get("/")
async def homepage():
    return FileResponse(BASE_DIR / "static" / "index.html") 