# image-classifier

[![CI](https://github.com/ethanh-roe/image-classifier/actions/workflows/ci.yaml/badge.svg)](https://github.com/ethanh-roe/image-classifier/actions/workflows/ci.yaml)

<!-- One sentence: what this is and what it's built with. Write it for a hiring manager skimming for 10 seconds. -->

## What it does

<!--
- What does a user send to the app, and what do they get back?
- Which endpoints exist (/predict, /health, /history), and what does each one do?
- What's the model, and why a small one?
- Where are predictions stored, and what happens when no database is configured?
-->

## How to run it

### With Docker Compose

<!--
- What does someone need installed first?
- The exact commands to start everything, and to stop it again.
- How to try it: the /docs page, or a curl example with a sample image.
- Note that the database password here is a local-only development value.
-->

### Image from GHCR

<!--
- How to pull and run the published image without cloning the repo.
- Which tags exist (latest, sha-...) and when you'd pick each one.
-->

### Run the tests

<!--
- Commands to install the dev dependencies and run pytest locally.
-->

## How CI works

<!--
- What triggers the workflow: pull requests vs. pushes to main?
- Walk through the stages: test -> build -> scan -> push. What does each one do?
- Why does the image only get pushed from main?
- Why scan before pushing, and why CRITICAL blocks the build while HIGH only reports?
- How does the workflow log in to GHCR without a stored secret (GITHUB_TOKEN)?
-->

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
