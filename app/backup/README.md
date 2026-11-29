# backup

Sauvegarde mensuelle de la base `olm`.

Toutes les commandes se lancent depuis le dossier `app/`.

| Fichier | Rôle |
| --- | --- |
| `backup.sh` | Boucle du conteneur `backup` : crée la sauvegarde du mois si elle manque |
| `dumps/` | Les sauvegardes, `olm-AAAA-MM.sql.gz` |

## Fonctionnement

Le service `backup` écrit chaque mois un dump complet de `olm`, compressé, dans `backup/dumps/olm-AAAA-MM.sql.gz`.

Il vérifie toutes les heures si le fichier du mois en cours existe et le crée sinon : la première sauvegarde est faite au démarrage, un redémarrage ne la refait pas. Le dump utilise `--single-transaction` : il est cohérent et ne bloque pas les écritures du collecteur.

Le conteneur utilise l'image `mysql:8.4.13`, la même que la base, pour son client `mysqldump` : même version que le serveur, sans image supplémentaire. Aucun serveur MySQL n'y est démarré. Il se connecte à `mysql-olm` par le réseau interne avec le compte `backup` (lecture seule, mot de passe `MYSQL_BACKUP_PASSWORD` de `.env`, voir [db/README.md](../db/README.md)).

```bash
docker compose logs backup
```

Résultat attendu : `backup to /backups/olm-AAAA-MM.sql.gz` puis `backup done`. En cas d'échec : `backup failed, retry in 1 hour`. `/backups` est le chemin de `backup/dumps/` dans le conteneur.

## Restauration

La restauration remplace le contenu des tables par celui du fichier : les données reçues depuis la sauvegarde sont perdues. Le collecteur est arrêté pendant l'opération.

```bash
docker compose stop collector
gunzip -c backup/dumps/olm-2026-11.sql.gz | docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot olm'
docker compose start collector
```

Testée dans une base séparée : contenu identique à l'original. La commande ci-dessus, qui écrase `olm`, n'a pas été exécutée.

## Droits sous Linux

Le conteneur écrit dans `backup/dumps/` avec l'utilisateur `mysql` de l'image (uid 999). Sous Linux, un dossier créé par l'utilisateur ou par Docker n'est pas accessible en écriture à cet uid : la sauvegarde échoue avec `backup failed, retry in 1 hour`. Une fois, avant ou après le premier démarrage :

```bash
mkdir -p backup/dumps
sudo chown 999:999 backup/dumps
```

La sauvegarde est faite à la vérification horaire suivante, ou immédiatement avec `docker compose restart backup`. Non testé.

Sous Windows avec Docker Desktop, aucun réglage n'est nécessaire.

## Limites

- Les fichiers ne sont jamais supprimés.
- Ils sont sur le même disque que la base : les copier ailleurs pour se protéger d'une panne de disque.
- Ils contiennent toutes les données en clair : `backup/dumps/` est exclu par `.gitignore`.
- `docker compose down -v` efface la base mais pas `backup/dumps/`.
