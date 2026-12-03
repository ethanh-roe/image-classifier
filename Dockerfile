# ---- Stage 1: build the Python environment ----
FROM python:3.12-slim AS builder
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
# install CPU-only torch/torchvision, then requirements.txt, into the venv

RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ---- Stage 2: the image you actually ship ----
FROM python:3.12-slim
ENV PATH="/opt/venv/bin:$PATH" TORCH_HOME=/opt/torch
# copy /opt/venv from the builder stage 
COPY --from=builder /opt/venv /opt/venv
# download the model weights now, at build time, into $TORCH_HOME
RUN python -c "from torchvision.models import MobileNet_V3_Small_Weights, mobilenet_v3_small; weights = MobileNet_V3_Small_Weights.DEFAULT; mobilenet_v3_small(weights=weights)"
# create a non-root user (useradd) and switch to it (USER)
RUN useradd appuser
USER appuser
WORKDIR /app
# copy the app code, owned by your new user
COPY --chown=appuser:appuser app.py .
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]