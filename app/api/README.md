# api

API Express en lecture seule sur la base `olm`, appelée par le front à travers le reverse proxy (`/api` et `/health`).

Les commandes se lancent depuis `app/`.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `server.js` | Middlewares, routes, 404 |
| `db/configDb.js` | Pool MySQL, compte `api_ro` (lecture seule), heures en UTC |
| `routes/live.route.js` | État à l'instant T |
| `routes/history.route.js` | Historique des trois tables |
| `routes/programs.route.js` | Liste des programmes et rapport d'un programme sur une période |
| `utils/handleError.js` | Erreur loggée côté serveur, message générique renvoyé |
| `utils/params.js` | Validation de `page`, `from`, `to` |
| `utils/signalValue.js` | Regroupe les colonnes `value_*` en une seule valeur |
| `Dockerfile` | Image de l'API |

Dépendances : `express`, `helmet`, `mysql2`, versions figées par `package-lock.json`.

## Routes

Toutes en `GET`. Les heures sont renvoyées en UTC (ISO 8601). Les données sont celles de `MACHINE_ID`.

| Route | Réponse |
| --- | --- |
| `/health` | `status` et `machineId` |
| `/api/live` | Dernière valeur de chaque nœud (`signals`, par NodeId), alarmes actives, dernier état du collecteur, heure de la dernière donnée reçue |
| `/api/history/latest` | Les 25 dernières lignes des trois tables, fusionnées, la plus récente en premier |
| `/api/history/collector-status` | Une page de 25 lignes, la plus récente en premier : `rows`, `total`, `page`, `pageSize` |
| `/api/history/alarm-events` | Idem (sans la colonne `raw`) |
| `/api/history/signal-values` | Idem, les colonnes `value_*` regroupées dans `value` |
| `/api/programs` | Noms de programme reçus (nœud `32`) |
| `/api/programs/report` | Rapport d'un programme sur une période |

Paramètres :
- Tables de l'historique : `page` (entier ≥ 1, défaut 1), `from` et `to` (dates ISO, optionnels, `to` exclu).
- `report` : `name`, `from`, `to`, obligatoires, `from` avant `to`.

Un paramètre invalide renvoie `400` avec `{ "error": "..." }`. Une route inconnue renvoie `404` avec `{ "error": "introuvable" }`. Une autre erreur renvoie `400` avec `{ "error": "Une erreur est survenue" }`, le détail étant loggé côté serveur. Toutes les requêtes SQL sont paramétrées.

## Alarmes et messages

Dans `alarm_events` :

| `active` | `retain` | Signification |
| --- | --- | --- |
| 1 | 1 | Activation d'une alarme |
| 0 | 0 | Désactivation |
| 1 | 0 | Message d'information ponctuel, jamais désactivé |

Une alarme est active si le dernier événement de sa condition est une activation. Les rapports ne comptent que les activations. Constaté sur les données du simulateur : les messages ponctuels ont tous la gravité 200 et n'ont jamais d'activation ni de désactivation.

## Rapport d'un programme

Les lancements sont reconstitués à partir des nœuds TRUMPF, en appliquant ensemble les changements de même horodatage (ils arrivent souvent en rafale) :

| Élément | Règle |
| --- | --- |
| Début | `35.Running` passe à 1 hors lancement. Le programme est la dernière valeur du nœud `32` |
| Fin | `35.Ended` (terminé) ou `35.Aborted` (abandonné) passe à 1 |
| Arrêt | `35.Running` passe de 1 à 0 sans fin. Classé opérateur si `35.StoppedOperator` est à 1, défaut si `35.StoppedMalfunction` est à 1 |
| Temps | Dernières valeurs de `43.GrossRunTime`, `43.NetRunTime`, `43.NetProcessingTime` (secondes, remis à 0 à chaque lancement) |
| Temps de tir laser | Dernière valeur de `59` (`NetBeamOnTime`). `null` s'il n'a jamais de valeur, ce qui est le cas sur le simulateur. Comportement sur une machine non vérifié |
| Alarmes | Activations survenues entre le début et la fin d'un lancement du programme |

Limites :
- Seuls les lancements commencés dans la période sont comptés. Un lancement non terminé à la fin de la période a une fin vide.
- Si aucune donnée n'est reçue pendant un lancement (collecteur ou machine arrêtés), le lancement s'étend jusqu'à la fin reçue après la reprise.
- La période du rapport n'est pas limitée : une période longue charge toutes les lignes d'état et de temps correspondantes.

## Sécurité

- Aucune authentification : toute personne qui joint l'API lit toutes les données. L'accès est à restreindre en amont (reverse proxy, réseau).
- Lecture seule : compte MySQL `api_ro`, uniquement des routes `GET`.
- En-têtes HTTP posés par `helmet`.

## Conteneur

Service `api` de `app/docker-compose.yml`. Port publié : `API_PORT` sur `127.0.0.1`. Réseaux : `olm-app-internal` (MySQL) et `olm-app-net` (publication du port). Utilisateur non root (`node`), système de fichiers en lecture seule, `cap_drop: ALL`, `no-new-privileges`, logs limités à 3 fichiers de 10 Mo.

```bash
docker compose up -d --build api
docker compose logs -f api
```
