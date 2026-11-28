#!/usr/bin/env bash
# Encrypted database backup with a restore check (SS-121).
#
# Dumps the source database, proves the dump restores into an empty throwaway database, and only then
# writes it encrypted with an age public key. The private key is never needed here: only the owner holds
# it, and only a restore needs it. The plaintext dump lives in a private temporary directory that is
# removed on exit, so a failed check leaves no output file.
#
# Environment:
#   SOURCE_DATABASE_URL  connection string of the database to back up (never printed)
#   VERIFY_DATABASE_URL  connection string of an EMPTY throwaway database used for the restore check
#   AGE_RECIPIENT        age public key (starts with age1) that the dump is encrypted to
#   OUT_DIR              where the encrypted file is written (default: backups)
#   BACKUP_NAME          output name without extension (default: samska-<UTC timestamp>)
set -euo pipefail

: "${SOURCE_DATABASE_URL:?SOURCE_DATABASE_URL is required}"
: "${VERIFY_DATABASE_URL:?VERIFY_DATABASE_URL is required}"
: "${AGE_RECIPIENT:?AGE_RECIPIENT is required}"
out_dir="${OUT_DIR:-backups}"
name="${BACKUP_NAME:-samska-$(date -u +%Y%m%d-%H%M%S)}"

# A stray carriage return or newline from copying a secret breaks the connection string.
SOURCE_DATABASE_URL="$(printf '%s' "$SOURCE_DATABASE_URL" | tr -d '\r\n')"
VERIFY_DATABASE_URL="$(printf '%s' "$VERIFY_DATABASE_URL" | tr -d '\r\n')"
AGE_RECIPIENT="$(printf '%s' "$AGE_RECIPIENT" | tr -d '[:space:]')"

case "$AGE_RECIPIENT" in
  age1*) ;;
  *) echo "AGE_RECIPIENT must be an age public key (age1...). Never put the private key here." >&2; exit 2 ;;
esac

work="$(mktemp -d)"
chmod 700 "$work"
trap 'rm -rf "$work"' EXIT

sql() { psql "$1" --no-psqlrc --quiet --tuples-only --no-align --set ON_ERROR_STOP=1 --command "$2"; }

# Row counts of every table in public, one "table|count" line each, for the report.
table_counts() {
  sql "$1" "
    select table_name || '|' ||
      (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
    order by table_name"
}

echo "Dumping the source database..."
pg_dump "$SOURCE_DATABASE_URL" --format=custom --no-owner --no-acl --file "$work/dump"
[ -s "$work/dump" ] || { echo "The dump is empty." >&2; exit 1; }
pg_restore --list "$work/dump" > /dev/null

echo "Restoring into the throwaway database to prove the dump is usable..."
existing="$(sql "$VERIFY_DATABASE_URL" "select count(*) from information_schema.tables where table_schema = 'public'")"
if [ "$existing" != "0" ]; then
  echo "The verification database is not empty; refusing to restore into it." >&2
  exit 1
fi
pg_restore --exit-on-error --no-owner --no-acl --dbname "$VERIFY_DATABASE_URL" "$work/dump"

tables="$(table_counts "$VERIFY_DATABASE_URL")"
[ -n "$tables" ] || { echo "The restored database has no tables." >&2; exit 1; }
migrations="$(sql "$VERIFY_DATABASE_URL" "select count(*) from flyway_schema_history where success")"
failed="$(sql "$VERIFY_DATABASE_URL" "select count(*) from flyway_schema_history where not success")"
if [ "$migrations" -lt 1 ] || [ "$failed" != "0" ]; then
  echo "The restored migration history is empty or has failed entries." >&2
  exit 1
fi
echo "Restore check passed: $migrations migrations; tables and row counts:"
printf '%s\n' "$tables" | sed 's/^/  /'

mkdir -p "$out_dir"
age --recipient "$AGE_RECIPIENT" --output "$out_dir/$name.dump.age" "$work/dump"
[ -s "$out_dir/$name.dump.age" ] || { echo "The encrypted file is empty." >&2; exit 1; }
echo "Wrote $out_dir/$name.dump.age ($(wc -c < "$out_dir/$name.dump.age") bytes)."
