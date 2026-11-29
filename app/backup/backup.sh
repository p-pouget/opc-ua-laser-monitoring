#!/bin/sh
# Sauvegarde mensuelle de la base dans /backups (backup/dumps/ sur l'hôte) : un fichier par mois, jamais refait.
# Tourne en boucle dans le conteneur backup, vérifie toutes les heures.
set -eu
set -o pipefail

while true; do
  file="/backups/${DB_NAME}-$(date -u +%Y-%m).sql.gz"
  if [ ! -e "$file" ]; then
    echo "backup to $file"
    if mysqldump --host="$DB_HOST" --user="$DB_USER" --single-transaction --no-tablespaces "$DB_NAME" | gzip > "$file.tmp"; then
      mv "$file.tmp" "$file"
      echo "backup done"
    else
      rm -f "$file.tmp"
      echo "backup failed, retry in 1 hour"
    fi
  fi
  sleep 3600
done
