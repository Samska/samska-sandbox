#!/usr/bin/env bash
# Self-test of scripts/scan-secrets.sh and .githooks/pre-commit (SS-153) with synthetic values only.
# Fake secrets are assembled at run time so this file itself holds no secret-looking literal.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
fail() { echo "FAIL: $1" >&2; exit 1; }

mkdiff() { printf '+++ b/demo.txt\n@@ -0,0 +1 @@\n+%s\n' "$1"; }
blocks() { mkdiff "$1" | "$here/scan-secrets.sh" - 2>/dev/null && fail "not blocked: $2" || true; }
allows() { mkdiff "$1" | "$here/scan-secrets.sh" - 2>/dev/null || fail "wrongly blocked: $2"; }

fake40="$(printf 'a%.0s' {1..36})"
blocks "-----BEGIN RSA ""PRIVATE KEY-----" "private key header"
blocks "key=AKIA$(printf 'A%.0s' {1..16})" "cloud access key id"
blocks "token = ghp_${fake40}" "GitHub token"
blocks "const password = \"$(printf 'x%.0s' {1..20})\";" "quoted password"
allows "POSTGRES_PASSWORD=" "empty placeholder"
allows "password: \${POSTGRES_PASSWORD}" "environment reference"
allows "const secret = \"$(printf 'x%.0s' {1..20})\"; // pragma: allowlist secret" "allowlist marker"
allows "Use a long random password for the administrator." "plain prose"

# The hook, in a throwaway repository.
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/repo/scripts" "$work/repo/.githooks"
cp "$here/scan-secrets.sh" "$work/repo/scripts/"
cp "$here/../.githooks/pre-commit" "$work/repo/.githooks/"
cd "$work/repo"
git init -q
git config user.email test@example.com
git config user.name test
git config core.hooksPath .githooks

echo "hello" > ok.txt && git add ok.txt
git commit -q -m clean || fail "a clean commit was blocked"
printf 'trailing  \n' > ws.txt && git add ws.txt
git commit -q -m ws 2>/dev/null && fail "trailing whitespace was not blocked"
git reset -q ws.txt
printf 'token = ghp_%s\n' "$fake40" > leak.txt && git add leak.txt
git commit -q -m leak 2>/dev/null && fail "a secret was not blocked"
git reset -q leak.txt
echo "x=1" > .env && git add -f .env
git commit -q -m env 2>/dev/null && fail "a .env file was not blocked"
echo "pre-commit and scanner: OK"
