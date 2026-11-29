#!/usr/bin/env bash
# Scans added lines of a unified diff for likely secrets (SS-153).
# Usage: scan-secrets.sh            scans `git diff --cached` (the staged change)
#        scan-secrets.sh -          scans a unified diff read from standard input
# Exit 0: nothing found. Exit 1: a likely secret was found (file and line only; the value is never printed).
# A line containing "pragma: allowlist secret" is skipped. Synthetic examples in tests use that marker
# or are assembled at run time. This is a guard for obvious mistakes; GitGuardian remains the authority.
set -euo pipefail

if [[ "${1:-}" == "-" ]]; then
  diff_cmd=(cat)
else
  diff_cmd=(git diff --cached -U0 --no-color --diff-filter=ACMR)
fi

patterns=(
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  'AKIA[0-9A-Z]{16}'
  'gh[pousr]_[A-Za-z0-9]{30,}'
  'github_pat_[A-Za-z0-9_]{30,}'
  'xox[abprs]-[A-Za-z0-9-]{10,}'
  'sk-[A-Za-z0-9]{32,}'
  '(password|passwd|secret|api[_-]?key|token)["'"'"']?[[:space:]]*[:=][[:space:]]*["'"'"'][A-Za-z0-9/+_=.-]{16,}["'"'"']'
)

found=0
file=""
line=0
while IFS= read -r row; do
  case "$row" in
    '+++ b/'*) file="${row#+++ b/}"; continue ;;
    '+++ '*) file=""; continue ;;
    '@@ '*)
      hunk="${row#*+}"; hunk="${hunk%% *}"; line="${hunk%%,*}"; line=$((line - 1)); continue ;;
    '+'*) line=$((line + 1)) ;;
    *) continue ;;
  esac
  content="${row:1}"
  [[ "$content" == *"pragma: allowlist secret"* ]] && continue
  for p in "${patterns[@]}"; do
    if [[ "$content" =~ $p ]]; then
      printf 'Possible secret in %s:%s (pattern: %s)\n' "${file:-stdin}" "$line" "${p:0:24}" >&2
      found=1
      break
    fi
  done
done < <("${diff_cmd[@]}")

if [[ "$found" -ne 0 ]]; then
  echo "Commit blocked. Remove the value, use an environment variable, or mark a synthetic example with: pragma: allowlist secret" >&2
  exit 1
fi
