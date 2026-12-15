# 1: Create python environment
FROM python:3.12-slim AS builder
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
# install CPU-only torch/torchvision
# - Installing CPU-only libraries excludes files for a GPU
#   which is not used in this container.
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# 2: Ship image
FROM python:3.12-slim
ENV PATH="/opt/venv/bin:$PATH" TORCH_HOME=/opt/torch
# copy /opt/venv from the builder stage so we keep
# the environment but leave behind unused build tools
# that are dead weight (no build tools in this project
# but good practice).
COPY --from=builder /opt/venv /opt/venv
# Create models with pretrained weights during build 
# phase so the weights are only downloaded then and 
# not everytime the container is started.
RUN python -c "from torchvision.models import MobileNet_V3_Small_Weights, mobilenet_v3_small; weights = MobileNet_V3_Small_Weights.DEFAULT; mobilenet_v3_small(weights=weights)"
# creates a non-root user and switch to it (protects
# against container breakouts)
RUN useradd appuser
USER appuser
WORKDIR /app
# Adds appuser as owner and copys app.py and /static
COPY --chown=appuser:appuser app.py .
COPY --chown=appuser:appuser static/ ./static
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]