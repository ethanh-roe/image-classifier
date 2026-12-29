# image-classifier

![App Preview](media/image.png)

[![CI](https://github.com/ethanh-roe/image-classifier/actions/workflows/ci.yaml/badge.svg)](https://github.com/ethanh-roe/image-classifier/actions/workflows/ci.yaml)

<!-- One sentence: what this is and what it's built with. Write it for a hiring manager skimming for 10 seconds. -->
A web app that classifies images, giving confidence levels for the three most likely classifications. Built with Python, FastAPI, PyTorch, PostgreSQL and containerized with Docker.

## What it does

<!--
- What does a user send to the app, and what do they get back?
- Which endpoints exist (/predict, /health, /history), and what does each one do?
- What's the model, and why a small one?
- Where are predictions stored, and what happens when no database is configured?
-->
The endpoints used by the app are defined below:
- /predict: Receives image file via HTTP and uses a torch model to classify the image. It saves the prediction with the filename and the top label with its probability.
- /health: Outputs the app's status, PyTorch version and whether a database is configured.
- /history: Outputs the history of images classified via /predict stored in the database.

The functions for each endpoint are located in app.py

## Features

## Tech stack
- **API:** Python, FastAPI
- **Model:** PyTorch (MobileNetV3, pretrained)
- **Database:** PostgreSQL
- **Containers:** Docker, Docker Compose
- **Testing:** pytest, Testcontainers
- **CI/CD:** Github Actions, Trivy, GitHub Container Registry

## How to run it

### Prerequisites

- [Docker](https://docs.docker.com/get-started/get-docker/) with Docker Compose v2 (included in Docker Desktop)
- Python 3.12, onlt to run the tests

### With Docker Compose (app + PostgreSQL)

This runs the app together with a PostgreSQL database, so `/history` keeps your past predictions.

1. Clone the repo and create your local environment file:

   ```bash
   git clone https://github.com/ethanh-roe/image-classifier.git
   cd image-classifier
   cp .env.example .env
   ```

   Edit `.env` and set `POSTGRES_PASSWORD`. It's only used between the two local containers, and `.env` is ignored by git.

2. Build and start everything in the background:

   ```bash
   docker compose up -d --build
   ```

   The first build downloads PyTorch and the model weights, so it takes a few minutes. The app waits for the database's health check before starting.

3. Open <http://localhost:8000>.

Useful commands:

| Command | What it does |
| --- | --- |
| `docker compose logs -f app` | Follow the app's logs |
| `docker compose ps` | Show the containers and their health |
| `docker compose down` | Stop and remove the containers. Saved predictions are kept in the `pgdata` volume. |
| `docker compose down -v` | Same, but also **deletes the database volume** and all saved predictions |

### Image from GHCR (app only)

CI publishes an image to the GitHub Container Registry on every push to `main`. You can run it without cloning the repo:

```bash
docker run --rm -p 8000:8000 ghcr.io/ethanh-roe/image-classifier:latest
```

This runs without a database, so classification works but `/history` reports that no database is configured.

Available tags:

- `latest`: the most recent build from `main`
- `sha-<short commit hash>`: the build from one specific commit. Use this to run or roll back to an exact version. The available tags are listed on the repo's **Packages** page.

### Development mode (auto-reload)

To edit `app.py` or the files in `static/` and see changes without rebuilding, mount the project folder into the container and run uvicorn with `--reload`:

```bash
docker build -t classifier:dev .
docker run --rm -p 8000:8000 -v "$PWD":/app classifier:dev \
  uvicorn app:app --host 0.0.0.0 --reload
```

Run this from the project folder. Changes to `requirements.txt` or the `Dockerfile` still need a rebuild.

### Run the tests (requires Docker)
 
```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt -r requirements-dev.txt
pytest -v
```

The first `pip install` gets the CPU-only build of PyTorch, which is much smaller than the default GPU build. CI runs the same steps on every push to main and pull request.

## Usage

### Web page

Open <http://localhost:8000>, choose an image and click **Classify**. The page shows:

- a preview of the image you chose
- the top 3 predicted labels, each with a probability bar
- a table of previous uploads (when running with the database)

Choosing a file that isn't an image shows an error instead.

### Interactive API docs

FastAPI generates interactive documentation at <http://localhost:8000/docs>. Open **POST /predict**, click **Try it out**, choose an image and click **Execute**.

### From the command line

Classify an image (a sample is included in `media/`):

```bash
curl -F "file=@media/dog.jpg" http://localhost:8000/predict
```

The response lists the top 3 labels with their probabilities, from 0 to 1. Example shape (your values will differ):

```json
{
  "filename": "dog.jpg",
  "predictions": [
    {"label": "golden retriever", "probability": 0.8123},
    {"label": "Labrador retriever", "probability": 0.0912},
    {"label": "kuvasz", "probability": 0.0201}
  ]
}
```

See recent predictions, newest first:

```bash
curl http://localhost:8000/history
```

Check that the app is running:

```bash
curl http://localhost:8000/health
```

### Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Web page for uploading and classifying images |
| `POST` | `/predict` | Classify an uploaded image. Send it as multipart form data in a field named `file`. Returns the top 3 labels with probabilities. |
| `GET` | `/history` | The 20 most recent predictions (top label only), newest first. Returns an empty list and a message when no database is configured. |
| `GET` | `/health` | App status, the PyTorch version, and whether a database is configured |
| `GET` | `/docs` | Interactive API documentation |

### Errors

| Status | When |
| --- | --- |
| `400` | The uploaded file isn't an image the app can open. The response's `detail` says `"Upload a JPEG or PNG image"`. |
| `422` | The request is missing the `file` field, or the upload has no filename. FastAPI returns a list of validation errors in `detail`. |

## How CI works

<!--
- What triggers the workflow: pull requests vs. pushes to main?
- Walk through the stages: test -> build -> scan -> push. What does each one do?
- Why does the image only get pushed from main?
- Why scan before pushing, and why CRITICAL blocks the build while HIGH only reports?
- How does the workflow log in to GHCR without a stored secret (GITHUB_TOKEN)?
-->
Anytime a pull request is opened or updated the tests (found in /tests) are run automatically. When a pull request is merged into main it automatically runs the tests again, builds the image, scans the image and then publishes to the GitHub Container Registry if no fixable CRITICAL vulnerabilities are found. If the scan reports a CRITICAL vulnerability it fails the job. If the scan reports a HIGH vulnerability it reports it but does not stop the job. Failing on every HIGH vulnerability is unnecessary as the image may not use the package the vulnerability is from. Reporting them allows me to determine if a fix is necessary or not.

## What I learned

<!--
- 3-5 concrete lessons, each one tied to something in this repo.
- Your "what broke" stories: the problem, how you found it, how you fixed it.
  Ideas: mismatched torch/torchvision from two package indexes, the ghrc.io typo,
  YAML lists vs maps in compose.yaml, the layer-cache order in the Dockerfile.
- Numbers if you have them, e.g. image size before and after the multi-stage build.
  (Your earlier notes, with the 1.63GB figure, are in git: git show 16130a5:README.md)
-->

## How I used AI

<!--
- What CLAUDE.md is, and how it set Claude Code up as a tutor and reviewer instead of a ghostwriter.
- What you wrote yourself, and what Claude helped with (hints, error reading, reviews).
- Keep it short and honest.
-->
