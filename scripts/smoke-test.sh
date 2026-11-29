#!/usr/bin/env bash
# Post-deploy smoke test (SS-118): a few read-only requests that prove a deployed store answers and still
# refuses what it must. It signs in nowhere and changes nothing.
#
# Usage: scripts/smoke-test.sh <base-url>        for example https://store.samska.dev
#   SMOKE_TARGET=backend   check the backend directly (local runs): skips the web-only checks
#   SMOKE_WAIT_SECONDS=N   wait up to N seconds for the site to answer first (default 0)
set -u

base="${1:-}"
if [ -z "$base" ]; then
  echo "usage: $0 <base-url>" >&2
  exit 2
fi
base="${base%/}"
target="${SMOKE_TARGET:-web}"
wait_seconds="${SMOKE_WAIT_SECONDS:-0}"
failures=0

check() {
  # check <name> <expected status> <path> [body pattern]
  local name="$1" expected="$2" path="$3" pattern="${4:-}"
  local out status body
  out="$(curl --silent --show-error --max-time 15 --write-out $'\n%{http_code}' "$base$path" 2>&1)" || {
    echo "FAIL $name: request failed: ${out%%$'\n'*}"
    failures=$((failures + 1))
    return
  }
  status="${out##*$'\n'}"
  body="${out%$'\n'*}"
  if [ "$status" != "$expected" ]; then
    echo "FAIL $name: $path answered $status, expected $expected"
    failures=$((failures + 1))
  elif [ -n "$pattern" ] && ! printf '%s' "$body" | grep -Eq "$pattern"; then
    echo "FAIL $name: $path answered $status but the body does not match $pattern"
    failures=$((failures + 1))
  else
    echo "ok   $name"
  fi
}

# Wait for the site to answer at all (a deploy may still be starting).
ready_path="/healthz"
[ "$target" = "backend" ] && ready_path="/actuator/health"
deadline=$((SECONDS + wait_seconds))
until [ "$(curl --silent --output /dev/null --max-time 10 --write-out '%{http_code}' "$base$ready_path")" = "200" ]; do
  if [ "$SECONDS" -ge "$deadline" ]; then
    break
  fi
  sleep 5
done

if [ "$target" = "web" ]; then
  check "web health" 200 "/healthz"
  check "single-page application" 200 "/" '<div id="root"'
  check "client route falls back to the application" 200 "/admin/security" '<div id="root"'
  headers="$(curl --silent --head --max-time 15 "$base/" 2>&1)"
  case "$base" in
    https://*)
      if printf '%s' "$headers" | grep -qi '^strict-transport-security:'; then
        echo "ok   HSTS on the site"
      else
        echo "FAIL HSTS on the site: header missing"
        failures=$((failures + 1))
      fi
      ;;
  esac
fi

if [ "$target" = "backend" ]; then
  check "backend health" 200 "/actuator/health" '"status" *: *"UP"'
fi
check "catalog is readable" 200 "/api/products" '^\{"items":\['
check "visitor has no session" 204 "/api/auth/me"
check "orders need sign-in" 401 "/api/orders"
check "admin screen needs sign-in" 401 "/api/admin/two-step"
check "admin orders need sign-in" 401 "/api/admin/orders"

if [ "$failures" -gt 0 ]; then
  echo "Smoke test FAILED: $failures check(s) failed for $base"
  exit 1
fi
echo "Smoke test passed for $base"
