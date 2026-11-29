# app

Application de collecte et de consultation. Elle se connecte au serveur OPC UA d'une machine TRUMPF, enregistre les signaux et les alarmes dans MySQL, et les met à disposition d'une interface web par une API en lecture seule.

Elle fonctionne sans le banc. Le simulateur et une machine réelle sont joints de la même façon, par `OPCUA_ENDPOINT` dans `.env` : rien n'y est simulé.

Toutes les commandes se lancent depuis le dossier `app/`.

## Architecture

```
machine OPC UA ──Basic256Sha256──▶ collector ──INSERT──▶ mysql ◀──SELECT── backup ──▶ backup/dumps/
                                                          ▲  ▲
                                                          │  └──── adminer ◀── 127.0.0.1:8081
                                                          └─SELECT─ api ◀── 127.0.0.1:API_PORT ◀────┐
                                                                    front ◀── 127.0.0.1:FRONT_PORT ◀┴── reverse proxy
```

L'API et le front sont deux conteneurs. Un reverse proxy, hors du projet, les réunit sous une même adresse : `/api` et `/health` vers l'API, le reste vers le front. Le navigateur appelle l'API en relatif, sans CORS.

| Service | Dossier | Rôle |
| --- | --- | --- |
| `collector` | [collector/](collector/README.md) | Abonnement OPC UA aux signaux et alarmes, écriture en base |
| `mysql` (`mysql-olm`) | [db/](db/README.md) | Base de données |
| `backup` | [backup/](backup/README.md) | Sauvegarde mensuelle de la base |
| `adminer` (`adminer-olm`) | [db/](db/README.md#adminer) | Interface web de la base |
| `api` | [api/](api/README.md) | API en lecture seule |
| `front` | [front/](front/README.md) | Interface web : en cours, historique, programmes |
| `browse` | [tools/](tools/README.md) | À la demande : export de l'espace d'adresses OPC UA, génération de `nodes.json` |

## Configuration

`app/.env`, créé depuis `.env.example`, exclu par `.gitignore`.

| Variables | Détails |
| --- | --- |
| `OPCUA_ENDPOINT`, `OPCUA_USERNAME`, `OPCUA_PASSWORD` | Adresse et compte de la machine : [collector/README.md](collector/README.md#connexion) |
| `MACHINE_ID` | Identifiant de la machine dans la base |
| `MYSQL_DATABASE`, `MYSQL_*_PASSWORD` | Nom de la base et mots de passe des comptes : [db/README.md](db/README.md#comptes-et-mots-de-passe) |
| `API_PORT`, `FRONT_PORT` | Ports de l'API et du front sur `127.0.0.1`, vers lesquels pointe le reverse proxy |

## Premier démarrage

Prérequis : Docker avec Docker Compose, et une machine OPC UA joignable (une machine TRUMPF équipée de l'interface OPC UA, ou le simulateur de [banc-usine](../banc-usine/README.md)).

1. Créer `.env` (`cp .env.example .env`) et renseigner les variables.
2. Sous Linux : donner les droits sur `backup/dumps/`, voir [backup/README.md](backup/README.md#droits-sous-linux).
3. Démarrer : `docker compose up -d --build`.
4. Créer les tables, voir [db/README.md](db/README.md#migrations).
5. Approuver les certificats, voir [collector/README.md](collector/README.md#certificats).
6. Vérifier : `docker compose logs collector` affiche `connected`, et l'interface répond à travers le reverse proxy.

## Commandes courantes

```bash
docker compose ps                  # état des conteneurs
docker compose logs -f collector   # logs du collecteur
docker compose stop                # arrêt
docker compose up -d               # redémarrage
docker compose up -d --build       # après modification du code ou de collector/nodes.json
```

`docker compose down` supprime les conteneurs et garde les données. `docker compose down -v` efface aussi les volumes : la base et les certificats.

## Réseaux

| Réseau | Conteneurs | Rôle |
| --- | --- | --- |
| `olm-app-internal` (interne, sans sortie) | `mysql`, `backup`, `collector`, `adminer`, `api` | Accès à la base. `mysql` et `backup` ne sont que sur ce réseau : ils ne peuvent joindre ni Internet ni la machine |
| `olm-app-net` (normal) | `collector`, `browse`, `adminer`, `api`, `front` | Accès à la machine pour `collector` et `browse`, publication du port pour `adminer`, `api` et `front` |

Les réseaux sont créés par `docker compose up`. `app/` n'a aucun réseau commun avec `banc-usine/`. Les conteneurs sur `olm-app-net` gardent une sortie vers Internet : la couper demanderait un pare-feu, hors du projet.

## Ports publiés

| Port | Service | Adresse |
| --- | --- | --- |
| `8081` | `adminer` | `127.0.0.1` |
| `API_PORT` | `api` | `127.0.0.1` |
| `FRONT_PORT` | `front` | `127.0.0.1` |

MySQL n'est publié nulle part. Docker peut contourner le pare-feu de l'hôte : vérifier dans la colonne `PORTS` de `docker compose ps`, dans `app/` comme dans `banc-usine/`, qu'aucun port n'est publié sur `0.0.0.0`.

## Avec le simulateur

- Démarrer `banc-usine/` : voir [banc-usine/README.md](../banc-usine/README.md). Sous Linux, régler son adresse de publication : [banc-usine/README.md](../banc-usine/README.md#sous-linux).
- Dans `.env` de `app/` : `OPCUA_ENDPOINT=opc.tcp://host.docker.internal:50000` et `MACHINE_ID=simulator`.

## Avec une machine TRUMPF

Seul `app/` est utilisé. Le code est le même qu'avec le simulateur. À adapter :

- dans `.env` : `OPCUA_ENDPOINT`, le compte OPC UA si nécessaire, `MACHINE_ID` ;
- `collector/nodes.json`, généré depuis un export de la machine : [tools/README.md](tools/README.md#nodesjs).

Les certificats sont à approuver des deux côtés : [collector/README.md](collector/README.md#certificats).
