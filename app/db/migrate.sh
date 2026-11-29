#!/bin/sh
# Applique dans l'ordre les fichiers de db/migrations pas encore passés.
#
#   docker compose exec mysql sh /db/migrate.sh
set -eu

export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
run_sql() { mysql --user=root --database="$MYSQL_DATABASE" "$@"; }

run_sql --execute="CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(255) PRIMARY KEY,
  applied_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3))
)"

for file in /db/migrations/*.sql; do
  [ -e "$file" ] || continue
  version=$(basename "$file")
  applied=$(run_sql --skip-column-names --execute="SELECT COUNT(*) FROM schema_migrations WHERE version = '$version'")
  [ "$applied" = 0 ] || continue
  echo "applying $version"
  run_sql < "$file"
  run_sql --execute="INSERT INTO schema_migrations (version) VALUES ('$version')"
done
echo "migrations up to date"
