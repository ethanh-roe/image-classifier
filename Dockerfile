# 1: Create python environment
FROM python:3.12-slim AS builder
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
# install CPU-only torch/torchvision
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# 2: Ship image
FROM python:3.12-slim
ENV PATH="/opt/venv/bin:$PATH" TORCH_HOME=/opt/torch
# copy /opt/venv from the builder stage 
COPY --from=builder /opt/venv /opt/venv
RUN python -c "from torchvision.models import MobileNet_V3_Small_Weights, mobilenet_v3_small; weights = MobileNet_V3_Small_Weights.DEFAULT; mobilenet_v3_small(weights=weights)"
# create a non-root user and switch to it
RUN useradd appuser
USER appuser
WORKDIR /app
# Add appuser as owner and copy app.py
COPY --chown=appuser:appuser app.py .
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]