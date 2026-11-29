#!/usr/bin/env bash
# One-command local setup: checks the tools, creates a local .env with a random
# database password when missing, starts PostgreSQL and installs the web
# dependencies. It is safe to run again. It never overwrites an existing .env
# and never prints the password.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

say() { printf '==> %s\n' "$1"; }
fail() { printf 'Error: %s\n' "$1" >&2; exit 2; }

say "Checking tools"
for tool in git java node npm docker; do
  command -v "$tool" >/dev/null 2>&1 || fail "$tool is not installed or not on PATH (see docs/LOCAL-DEVELOPMENT.md)"
done
docker compose version >/dev/null 2>&1 || fail "the Docker Compose plugin is missing"
docker info >/dev/null 2>&1 || fail "the Docker daemon is not running"

if [[ ! -f .env ]]; then
  say "Creating .env with a random local database password"
  password="$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  umask 077
  {
    echo "POSTGRES_HOST_PORT=5432"
    echo "POSTGRES_PASSWORD=${password}"
  } > .env
else
  say ".env already exists; leaving it unchanged"
fi

set -a
# shellcheck disable=SC1091
. ./.env
set +a
[[ -n "${POSTGRES_PASSWORD:-}" ]] || fail "POSTGRES_PASSWORD is empty in .env"

say "Starting PostgreSQL"
docker compose up -d --wait postgres

say "Installing web dependencies"
(cd web && npm ci --ignore-scripts)

if [[ -d .githooks ]] && git rev-parse --git-dir >/dev/null 2>&1; then
  say "Enabling the repository pre-commit hook"
  git config core.hooksPath .githooks
fi

say "Ready. Start the application with:"
printf '    set -a; . ./.env; set +a; ./scripts/dev.sh\n'
