# SS-152: One-Command Setup, Dev Container And Data Reset

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: [SS-152](https://github.com/Samska/samska-sandbox/issues/325)
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Local Development](../LOCAL-DEVELOPMENT.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why a new machine, session or agent should reach a running system with one command.
- What makes a setup script safe to run twice (idempotent).
- How to test a script that would otherwise start containers and delete data.

### Core — Know this for interviews

A setup script is documentation that runs. It must be idempotent, must not overwrite what a person already configured, and must never print or commit a secret. A destructive helper (reset) needs a confirmation and a narrow target.

## Concepts explained

An idempotent script checks the state before changing it: `.env` is created only if absent, and `docker compose up -d --wait` does nothing when the database is already healthy. A dev container is the same idea moved into an image, so the toolchain versions are part of the repository. Testing with a stub `docker` records the calls the script would make without touching real containers.

## How Samska uses it

`scripts/setup.sh`, `scripts/reset-local-data.sh`, `scripts/local-scripts-test.sh` and `.devcontainer/devcontainer.json`. The dev container uses Docker-in-Docker because the backend connects to PostgreSQL at `127.0.0.1`, which is then the container's own loopback.

The base image is pinned to `base:noble` (SS-155). The floating `base:ubuntu` tag moved to a release without the packages the Docker-in-Docker feature installs, and the build broke with no change in the repository: pin the base image of a build.

## Reference

- Issue: [SS-152 / #325](https://github.com/Samska/samska-sandbox/issues/325)
- Canonical documentation: [Local Development](../LOCAL-DEVELOPMENT.md)
