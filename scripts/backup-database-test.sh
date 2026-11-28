#!/usr/bin/env bash
# Self-test of scripts/backup-database.sh (SS-121) against a throwaway PostgreSQL server.
#
# Usage: TEST_SERVER_URL=postgresql://user:pass@host:port/postgres scripts/backup-database-test.sh
# The URL must point at the maintenance database of a disposable server: the test creates and drops
# databases named samska_backup_*.
set -euo pipefail

: "${TEST_SERVER_URL:?TEST_SERVER_URL is required}"
here="$(cd "$(dirname "$0")" && pwd)"
base="${TEST_SERVER_URL%/*}"
dbs="src verify restore nomig nomigv"
work="$(mktemp -d)"
sql() { psql "$1" --no-psqlrc --quiet --tuples-only --no-align --set ON_ERROR_STOP=1 --command "$2"; }
drop_all() { for d in $dbs; do sql "$TEST_SERVER_URL" "drop database if exists samska_backup_$d" > /dev/null 2>&1 || true; done; }
cleanup() { drop_all; rm -rf "$work"; }
trap cleanup EXIT
fail() { echo "FAIL: $1" >&2; exit 1; }

drop_all
for d in $dbs; do sql "$TEST_SERVER_URL" "create database samska_backup_$d" > /dev/null; done
src="$base/samska_backup_src"
verify="$base/samska_backup_verify"
restore="$base/samska_backup_restore"

sql "$src" "create table flyway_schema_history (installed_rank int primary key, version text, success boolean not null);
  insert into flyway_schema_history values (1, '1', true), (2, '2', true);
  create table orders (id serial primary key, note text not null);
  insert into orders (note) select 'order ' || g from generate_series(1, 25) g;"

age-keygen -o "$work/key.txt" 2> /dev/null
recipient="$(age-keygen -y "$work/key.txt")"

echo "1. A good backup is encrypted and restores to identical row counts"
SOURCE_DATABASE_URL="$src" VERIFY_DATABASE_URL="$verify" AGE_RECIPIENT="$recipient" \
  OUT_DIR="$work/out" BACKUP_NAME=good "$here/backup-database.sh" > "$work/good.log"
[ -s "$work/out/good.dump.age" ] || fail "no encrypted file"
head -c 30 "$work/out/good.dump.age" | grep -q "age-encryption.org" || fail "file is not age-encrypted"
if grep -aq "PGDMP" "$work/out/good.dump.age"; then fail "plaintext dump marker found in the encrypted file"; fi
age --decrypt --identity "$work/key.txt" --output "$work/good.dump" "$work/out/good.dump.age"
pg_restore --exit-on-error --no-owner --dbname "$restore" "$work/good.dump"
[ "$(sql "$restore" 'select count(*) from orders')" = "25" ] || fail "restored order count differs"
[ "$(sql "$restore" 'select count(*) from flyway_schema_history')" = "2" ] || fail "restored migrations differ"
grep -q "orders|25" "$work/good.log" || fail "report does not list the row counts"

echo "2. A wrong key cannot decrypt the backup"
age-keygen -o "$work/other.txt" 2> /dev/null
if age --decrypt --identity "$work/other.txt" --output "$work/nope" "$work/out/good.dump.age" 2> /dev/null; then
  fail "decrypted with the wrong key"
fi

echo "3. A private key as recipient is refused"
if SOURCE_DATABASE_URL="$src" VERIFY_DATABASE_URL="$verify" AGE_RECIPIENT="AGE-SECRET-KEY-1ABC" \
  OUT_DIR="$work/out" BACKUP_NAME=badkey "$here/backup-database.sh" > /dev/null 2>&1; then
  fail "accepted a non-public key"
fi
[ ! -e "$work/out/badkey.dump.age" ] || fail "wrote a file with a bad key"

echo "4. An unreachable source fails and leaves no file"
if SOURCE_DATABASE_URL="postgresql://u:p@127.0.0.1:1/none" VERIFY_DATABASE_URL="$base/samska_backup_nomigv" \
  AGE_RECIPIENT="$recipient" OUT_DIR="$work/out" BACKUP_NAME=down "$here/backup-database.sh" > /dev/null 2>&1; then
  fail "succeeded with an unreachable source"
fi
[ ! -e "$work/out/down.dump.age" ] || fail "wrote a file for an unreachable source"

echo "5. A non-empty verification database is refused"
if SOURCE_DATABASE_URL="$src" VERIFY_DATABASE_URL="$restore" AGE_RECIPIENT="$recipient" \
  OUT_DIR="$work/out" BACKUP_NAME=dirty "$here/backup-database.sh" > /dev/null 2>&1; then
  fail "restored into a database that already had tables"
fi
[ ! -e "$work/out/dirty.dump.age" ] || fail "wrote a file after a refused restore"

echo "6. A source without migration history fails the restore check"
sql "$base/samska_backup_nomig" "create table orders (id int)"
if SOURCE_DATABASE_URL="$base/samska_backup_nomig" VERIFY_DATABASE_URL="$base/samska_backup_nomigv" \
  AGE_RECIPIENT="$recipient" OUT_DIR="$work/out" BACKUP_NAME=nomig "$here/backup-database.sh" > /dev/null 2>&1; then
  fail "accepted a database without migration history"
fi
[ ! -e "$work/out/nomig.dump.age" ] || fail "wrote a file without migration history"

echo "All backup script checks passed."
