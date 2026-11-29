#!/bin/sh
# Crée les comptes applicatifs. MySQL ne l'exécute qu'au premier démarrage, volume vide.
set -eu

MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --user=root <<EOF
CREATE USER 'collector'@'%' IDENTIFIED BY '$MYSQL_COLLECTOR_PASSWORD';
GRANT INSERT ON \`$MYSQL_DATABASE\`.* TO 'collector'@'%';

CREATE USER 'api_ro'@'%' IDENTIFIED BY '$MYSQL_API_RO_PASSWORD';
GRANT SELECT ON \`$MYSQL_DATABASE\`.* TO 'api_ro'@'%';

CREATE USER 'adminer'@'%' IDENTIFIED BY '$MYSQL_ADMINER_PASSWORD';
GRANT ALL PRIVILEGES ON \`$MYSQL_DATABASE\`.* TO 'adminer'@'%';

CREATE USER 'backup'@'%' IDENTIFIED BY '$MYSQL_BACKUP_PASSWORD';
GRANT SELECT, SHOW VIEW, TRIGGER ON \`$MYSQL_DATABASE\`.* TO 'backup'@'%';
EOF
