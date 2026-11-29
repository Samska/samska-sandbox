#!/usr/bin/env bash
# Self-test of scripts/setup.sh and scripts/reset-local-data.sh (SS-152) with a stub `docker`
# in a throwaway copy of the repository, so no real container or volume is touched.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
fail() { echo "FAIL: $1" >&2; exit 1; }

mkdir -p "$work/repo/scripts" "$work/repo/web" "$work/bin"
cp "$here/setup.sh" "$here/reset-local-data.sh" "$work/repo/scripts/"
cp "$here/../compose.yaml" "$work/repo/"
# Tool stubs: every external call is recorded, none is executed.
for tool in docker java node npm; do
  printf '#!/usr/bin/env bash\necho "%s $*" >> "$STUBLOG"\nexit 0\n' "$tool" > "$work/bin/$tool"
  chmod +x "$work/bin/$tool"
done
export STUBLOG="$work/calls.log"
: > "$STUBLOG"
export PATH="$work/bin:$PATH"
cd "$work/repo"
git init -q

bash scripts/setup.sh > /dev/null
[[ -s .env ]] || fail ".env was not created"
grep -Eq '^POSTGRES_PASSWORD=.{48}$' .env || fail "the password is not a 48-character random value"
[[ "$(stat -c %a .env)" == "600" ]] || fail ".env is not private (600)"
grep -q 'docker compose up -d --wait postgres' "$STUBLOG" || fail "PostgreSQL was not started"

cp .env .env.before
bash scripts/setup.sh > /dev/null
cmp -s .env .env.before || fail "a second run changed .env"

if echo "no" | bash scripts/reset-local-data.sh > /dev/null; then fail "reset ran without confirmation"; fi
grep -q 'down -v' "$STUBLOG" && fail "reset removed data after a refusal"
echo "reset" | bash scripts/reset-local-data.sh > /dev/null
grep -q 'docker compose down -v' "$STUBLOG" || fail "reset did not remove the volume"
bash scripts/reset-local-data.sh --yes > /dev/null || fail "--yes failed"
rm .env
if bash scripts/reset-local-data.sh --yes > /dev/null 2>&1; then fail "reset ran without .env"; fi
echo "local scripts: OK"
