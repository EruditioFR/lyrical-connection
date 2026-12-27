#!/usr/bin/env bash
# Rejoue la migration du réseau sur une base PostgreSQL jetable et affiche chaque cas
# (« attendu … » à comparer au résultat). Usage : PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${TEST_DB:-lyrisphere_test}
psql -q -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/supabase_stub.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -1 -f supabase/migrations/20261227100000_artist_network_public_pages.sql 2>&1 | grep -v NOTICE || true
psql -q -tA -F ' | ' -d "$DB" -f supabase/tests/artist_network_public_pages.test.sql 2>&1 | grep -v '^t$' | grep -v '^$'
