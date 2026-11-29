# db

Base MySQL `8.4.13` de l'application. Ce dossier contient la création des comptes et les migrations (création des tables).

Toutes les commandes se lancent depuis le dossier `app/`.

## Principe

Les données brutes sont la vérité : chaque changement reçu par le collecteur est stocké tel quel, chaque signal indépendamment. Le regroupement (par programme, par période) se fait à la lecture, dans l'API.

Les heures sont en UTC, au type `DATETIME(3)` (à la milliseconde).

## Tables

| Table               | Contenu                                                                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `signal_values`     | Une ligne par changement de signal : `node_id`, `name`, la valeur dans une seule des colonnes `value_bool`, `value_num`, `value_text` ou `value_json`, `status_code`, `source_ts`, `server_ts` |
| `alarm_events`      | Une ligne par événement d'alarme : identifiant, message, gravité, état actif, et l'événement complet dans `raw` (JSON)                                                                         |
| `collector_status`  | Les connexions et déconnexions du collecteur, avec la raison                                                                                                                                   |
| `schema_migrations` | La liste des migrations déjà appliquées (voir plus bas)                                                                                                                                        |

Les trois premières ont `time` (heure de réception par le collecteur) et `machine_id`, indexés.

Un signal qui ne change pas n'a pas de nouvelle ligne : sa valeur à un instant donné est sa dernière ligne avant cet instant.

## Comptes et mots de passe

Chaque compte a son mot de passe dans `app/.env` :

| Compte      | Mot de passe dans `.env`   | Droits                                                      | Utilisé par                                                      |
| ----------- | -------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------- |
| `root`      | `MYSQL_ROOT_PASSWORD`      | Tout, mais uniquement depuis l'intérieur du conteneur MySQL | Les commandes d'administration (`docker compose exec mysql ...`) |
| `collector` | `MYSQL_COLLECTOR_PASSWORD` | Ajouter des lignes (`INSERT`) dans `olm`                    | Le collecteur                                                    |
| `api_ro`    | `MYSQL_API_RO_PASSWORD`    | Lire (`SELECT`) dans `olm`                                  | L'API ([api/README.md](../api/README.md))                        |
| `backup`    | `MYSQL_BACKUP_PASSWORD`    | Lire `olm`, rien modifier                                   | Le conteneur de sauvegarde                                       |
| `adminer`   | `MYSQL_ADMINER_PASSWORD`   | Tout sur la base `olm`, rien sur le reste du serveur        | Adminer                                                          |

Le nom de la base est `MYSQL_DATABASE` (`olm`).

Les comptes sont créés par `init/01-users.sh`, que l'image MySQL exécute une seule fois, au premier démarrage sur un volume `mysql_data` vide (montage `./db/init:/docker-entrypoint-initdb.d:ro` du compose).

### Changer un mot de passe

Modifier `.env` ne change pas le mot de passe enregistré dans la base. Après modification de la variable, recréer les conteneurs puis appliquer la nouvelle valeur (exemple pour `collector`) :

```bash
docker compose up -d
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "ALTER USER '\''collector'\''@'\''%'\'' IDENTIFIED BY '\''$MYSQL_COLLECTOR_PASSWORD'\''"'
```

Pour `root`, le compte est `'root'@'localhost'`. Non testé.

## Migrations

La structure de la base (tables, colonnes, index) est définie uniquement par les fichiers SQL de `db/migrations/`, numérotés dans leur ordre d'application. Elle est ainsi identique sur chaque installation.

| Fichier                     | Effet                                                      |
| --------------------------- | ---------------------------------------------------------- |
| `001_create_raw_tables.sql` | Crée `signal_values`, `alarm_events` et `collector_status` |

Appliquer les migrations :

```bash
docker compose exec mysql sh /db/migrate.sh
```

`migrate.sh` garde la trace des fichiers déjà appliqués dans la **table** `schema_migrations` de la base `olm` (visible dans Adminer, pas dans le dossier du projet) :

| version                     | applied_at              |
| --------------------------- | ----------------------- |
| `001_create_raw_tables.sql` | 2026-11-01 19:30:11.105 |

À chaque lancement, il exécute dans l'ordre les fichiers de `db/migrations/` absents de cette table, puis les y ajoute. Un fichier n'est donc jamais appliqué deux fois, et le script peut être relancé sans risque. Il ne se lance jamais automatiquement.

Sur une installation neuve, le lancer juste après le premier `docker compose up` : tant que les tables n'existent pas, les écritures du collecteur sont perdues.

Pour modifier la structure, ajouter un fichier avec le numéro suivant, par exemple `002_add_unit_to_signal_values.sql`, puis relancer `migrate.sh`. Un fichier déjà appliqué ne doit jamais être modifié : il ne serait pas rejoué.

Si un fichier échoue en cours d'exécution, ce qui a déjà été exécuté n'est pas annulé (MySQL ne peut pas annuler un `CREATE TABLE` ou un `ALTER TABLE`) : corriger la base à la main avant de relancer.

## Sauvegarde

Sauvegarde mensuelle par le service `backup`, avec le compte `backup` : voir [backup/README.md](../backup/README.md).

## Purge

Pas de purge automatique : au volume mesuré sur le simulateur, la base tient des années.

Pour libérer de la place, supprimer une période déjà sauvegardée depuis Adminer, par exemple :

```sql
DELETE FROM signal_values WHERE time < '2027-01-01';
```

## Adminer

Interface web de consultation et de modification de la base : http://127.0.0.1:8081

| Champ           | Valeur                                 |
| --------------- | -------------------------------------- |
| Système         | MySQL                                  |
| Serveur         | `mysql`                                |
| Utilisateur     | `adminer`                              |
| Mot de passe    | `MYSQL_ADMINER_PASSWORD` de `app/.env` |
| Base de données | `olm`                                  |

Adminer est publié uniquement sur `127.0.0.1`. Depuis un autre poste, y accéder par un tunnel SSH. Ne jamais l'ouvrir sur Internet.

## Sécurité

- MySQL n'est publié nulle part, et il est seulement sur le réseau interne `olm-app-internal` : il ne peut joindre ni Internet ni la machine.
- `root` n'est accepté que depuis l'intérieur du conteneur.
- Chaque programme a son propre compte, limité à ce dont il a besoin.
- Oracle publie des correctifs de sécurité chaque trimestre, et une version épinglée ne se met pas à jour seule : suivre les nouvelles versions 8.4.
