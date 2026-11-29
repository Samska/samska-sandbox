#!/usr/bin/env bash
# Checks the web image's start-up configuration without building the application: renders the real nginx
# template and entrypoint script inside the stock nginx image and exercises the access modes with curl.
# Usage: scripts/verify-web-config.sh   (needs Docker; pulls the nginx-unprivileged image, and the caddy image only to make a bcrypt hash)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="nginxinc/nginx-unprivileged:1.29-alpine"
TMP="$(mktemp -d)"
NET="samska-verify-$$"
PORT_ON_HOST=18080
failures=0

cleanup() {
  docker rm -f samska-verify-web samska-verify-backend >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

check() { # description expected actual
  if [[ "$2" == "$3" ]]; then echo "ok   $1"; else echo "FAIL $1 (expected $2, got $3)"; failures=$((failures + 1)); fi
}

mkdir -p "$TMP/html"
echo '<h1>spa</h1>' > "$TMP/html/index.html"
mkdir -p "$TMP/html/fonts" && echo font > "$TMP/html/fonts/x.woff2"
docker network create "$NET" >/dev/null
# A stand-in backend named like the Compose service: any answer from it proves the proxy path works.
docker run -d --name samska-verify-backend --network "$NET" --network-alias backend "$IMAGE" >/dev/null
HASH="$(docker run --rm caddy:2-alpine caddy hash-password --plaintext 'verify-pass')"

start_web() { # extra docker args...
  docker rm -f samska-verify-web >/dev/null 2>&1 || true
  docker run -d --name samska-verify-web --network "$NET" -p "$PORT_ON_HOST:${PORT:-8080}" \
    -e NGINX_ENVSUBST_FILTER='^(PORT|API_UPSTREAM|API_RESOLVER|LISTEN_IPV6)$' "$@" \
    -v "$ROOT/web/nginx.conf.template:/etc/nginx/templates/default.conf.template:ro" \
    -v "$ROOT/web/docker-entrypoint.d/15-samska-env.envsh:/docker-entrypoint.d/15-samska-env.envsh:ro" \
    -v "$TMP/html:/usr/share/nginx/html:ro" "$IMAGE" >/dev/null
  for _ in $(seq 1 20); do
    curl -s -o /dev/null "localhost:$PORT_ON_HOST/healthz" && return 0
    sleep 0.5
  done
  return 1
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

# Private is the default and refuses to start without a credential.
if start_web 2>/dev/null; then check "private mode without credential refuses to start" refused started; else check "private mode without credential refuses to start" refused refused; fi

start_web -e DEMO_ACCESS_USER=visitor -e DEMO_ACCESS_HASH="$HASH"
check "private: site without password" 401 "$(code "localhost:$PORT_ON_HOST/")"
check "private: API without password" 401 "$(code "localhost:$PORT_ON_HOST/api/x")"
check "private: wrong password" 401 "$(code -u visitor:wrong "localhost:$PORT_ON_HOST/")"
check "private: site with password" 200 "$(code -u visitor:verify-pass "localhost:$PORT_ON_HOST/")"
check "private: API proxied with password" 404 "$(code -u visitor:verify-pass "localhost:$PORT_ON_HOST/api/x")"
check "private: health check stays open" 200 "$(code "localhost:$PORT_ON_HOST/healthz")"

PORT=9090 start_web -e WEB_ACCESS=none -e PORT=9090
check "open mode on a custom PORT: site" 200 "$(code "localhost:$PORT_ON_HOST/")"
check "open mode: API proxied" 404 "$(code "localhost:$PORT_ON_HOST/api/x")"

# Browsers must keep using HTTPS: every kind of response carries HSTS (a location with its own add_header drops the inherited ones).
hsts() { curl -sI "$@" | tr -d '\r' | grep -ci '^strict-transport-security: max-age=31536000'; }
check "open mode: HSTS on the site" 1 "$(hsts "localhost:$PORT_ON_HOST/")"
check "open mode: HSTS on the API" 1 "$(hsts "localhost:$PORT_ON_HOST/api/x")"
check "open mode: HSTS on fonts" 1 "$(hsts "localhost:$PORT_ON_HOST/fonts/x.woff2")"

# Self-hosted fonts are served from this origin, cached, and a missing one is a 404 rather than the SPA page.
check "open mode: font file" 200 "$(code "localhost:$PORT_ON_HOST/fonts/x.woff2")"
check "open mode: font cache header" "max-age=2592000" "$(curl -sI "localhost:$PORT_ON_HOST/fonts/x.woff2" | tr -d '\r' | sed -n 's/^[Cc]ache-[Cc]ontrol: public, //p')"
check "open mode: missing font is 404" 404 "$(code "localhost:$PORT_ON_HOST/fonts/missing.woff2")"

# The resolver must be the container's own DNS server, not Docker's 127.0.0.11 fallback (Railway has no
# 127.0.0.11: that was the 502 on the first deployment). The image sets NGINX_ENTRYPOINT_LOCAL_RESOLVERS.
grep -q '^ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1$' "$ROOT/web/Dockerfile" && dockerfile_env=set || dockerfile_env=missing
check "web/Dockerfile sets NGINX_ENTRYPOINT_LOCAL_RESOLVERS" set "$dockerfile_env"
docker rm -f samska-verify-web >/dev/null 2>&1 || true
rendered="$(docker run --rm --network bridge --dns 203.0.113.53 \
  -e NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 -e WEB_ACCESS=none \
  -e NGINX_ENVSUBST_FILTER='^(PORT|API_UPSTREAM|API_RESOLVER|LISTEN_IPV6)$' \
  -v "$ROOT/web/nginx.conf.template:/etc/nginx/templates/default.conf.template:ro" \
  -v "$ROOT/web/docker-entrypoint.d/15-samska-env.envsh:/docker-entrypoint.d/15-samska-env.envsh:ro" \
  --entrypoint sh "$IMAGE" -c '/docker-entrypoint.sh nginx -t >/dev/null 2>&1; grep -m1 resolver /etc/nginx/conf.d/default.conf')"
check "upstream resolver is the container's DNS server" "resolver 203.0.113.53 valid=10s ipv6=on;" "$(echo "$rendered" | sed 's/^ *//')"

if [[ "$failures" -ne 0 ]]; then echo "$failures check(s) failed" >&2; exit 1; fi
echo "All web configuration checks passed."
