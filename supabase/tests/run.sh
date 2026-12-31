#!/usr/bin/env bash
# Rejoue les migrations (réseau, coordonnées, carrière, actualités) sur une base PostgreSQL jetable et affiche chaque cas
# (« attendu … » à comparer au résultat). Usage : PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${TEST_DB:-lyrisphere_test}
psql -q -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/supabase_stub.sql
for m in 20261227100000_artist_network_public_pages 20261228100000_protect_contact_details 20261229100000_career_tracking 20261231100000_news_feed; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -1 -f "supabase/migrations/$m.sql" 2>&1 | grep -v NOTICE || true
done
for t in artist_network_public_pages protect_contact_details career_tracking news_feed; do
  echo "== $t"
  psql -q -tA -F ' | ' -d "$DB" -f "supabase/tests/$t.test.sql" 2>&1 | grep -v '^t$' | grep -v '^$'
  # chaque fichier de test repart d'une base propre
  psql -q -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/supabase_stub.sql
  for m in 20261227100000_artist_network_public_pages 20261228100000_protect_contact_details 20261229100000_career_tracking 20261231100000_news_feed; do
    psql -q -v ON_ERROR_STOP=1 -d "$DB" -1 -f "supabase/migrations/$m.sql" 2>&1 | grep -v NOTICE || true
  done
done
