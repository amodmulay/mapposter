#!/usr/bin/env bash
# Tests the migration on a throwaway local database. Needs PostgreSQL 16+ server binaries.
#   PG_BIN=/usr/lib/postgresql/16/bin supabase/tests/run.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
bin=${PG_BIN:-$(pg_config --bindir)}
data=$(mktemp -d)
trap '"$bin/pg_ctl" -D "$data/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$data"' EXIT
"$bin/initdb" -D "$data/db" -U postgres -A trust >/dev/null
"$bin/pg_ctl" -D "$data/db" -o "-c listen_addresses='' -k $data" -w start >/dev/null
for file in "$here/stubs.sql" "$here"/../migrations/*.sql "$here/analytics.sql"; do
  psql -h "$data" -U postgres -v ON_ERROR_STOP=1 -q -f "$file" >/dev/null
done
echo 'Database tests passed.'
