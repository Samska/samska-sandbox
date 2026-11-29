#!/usr/bin/env bash
# Resets LOCAL data only: removes the local Compose PostgreSQL container and its
# volume, then starts an empty database (Flyway recreates the schema when the
# backend starts). Asks for confirmation unless --yes is given. It touches
# nothing but this repository's Compose project, never a hosted database.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

assume_yes=0
case "${1:-}" in
  "") ;;
  --yes) assume_yes=1 ;;
  *) printf 'Usage: %s [--yes]\n' "${0##*/}" >&2; exit 2 ;;
esac

[[ -f compose.yaml ]] || { echo "Error: compose.yaml not found next to this script's repository." >&2; exit 2; }
[[ -f .env ]] || { echo "Error: no .env; run scripts/setup.sh first." >&2; exit 2; }
command -v docker >/dev/null 2>&1 || { echo "Error: docker is not installed." >&2; exit 2; }

if [[ "$assume_yes" -ne 1 ]]; then
  echo "This deletes ALL local database data (Products, Orders, accounts) for this repository's Compose project."
  read -r -p "Type 'reset' to continue: " answer
  [[ "$answer" == "reset" ]] || { echo "Cancelled; nothing changed."; exit 1; }
fi

set -a
# shellcheck disable=SC1091
. ./.env
set +a

echo "==> Removing the local PostgreSQL container and volume"
docker compose down -v
echo "==> Starting an empty PostgreSQL"
docker compose up -d --wait postgres
echo "Done. Start the backend to recreate the schema and sample data."
