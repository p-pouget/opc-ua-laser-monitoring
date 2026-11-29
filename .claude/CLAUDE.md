# CLAUDE.md — opc-ua-laser-monitoring

> **Claude : ne fais que ce qui est demandé et ce qui sert maintenant. N'ajoute rien par anticipation
> (variables, options, contrôles, fichiers). Annonce ce que tu lances avant de le lancer.
> Vérifie chaque affirmation (code, commande) avant de la livrer.**

Réponds et commente en **français**. Code, noms de variables et commits en anglais.
Principe directeur : **rester simple.** Aucune brique, framework ou abstraction en plus sans me demander.

## 1. But

Collecter et consulter les données d'une machine laser TRUMPF par son interface OPC UA :
qualité, analyse, maintenance. Dépôt open source, licence MIT.

- Pas encore de machine (option OPC UA non activée) : on travaille contre le **simulateur officiel
  TRUMPF** (`TRUMPF-IoT/OpcUaMachineTools`, `MachineDemoServer/Python`). Ses données sont des
  enregistrements de 2021 : ce n'est pas notre machine.
- Siemens (OPC UA Sinumerik) : hors périmètre.
- `first-try-test-trumpf` est un premier essai : référence seulement, on ne le copie pas.

## 2. État

| Étape | État |
|---|---|
| banc-usine (simulateur + Toxiproxy) | Fait |
| Collecteur OPC UA → MySQL | Fait |
| Base MySQL, comptes, migrations, sauvegarde mensuelle | Fait |
| Outils : `browse.js` (export de l'espace d'adresses), `nodes.js` (génère `nodes.json`) | Fait |
| API Express (lecture seule) + front React | Fait |
| Documentation (README par dossier, README racine, LICENSE) | Fait |
| Publication GitHub | En cours (supprimer les `NOTE.md` avant le premier commit) |
| Déploiement de la démo | À faire |
| Tests de résilience Toxiproxy | Coupure, trou noir, redémarrage, nœud inexistant testés une fois, sans script. Latence non testée |
| Bascule vers la vraie machine | À faire |

Avance étape par étape, montre le résultat et attends mon accord avant la suivante.

## 3. Structure

    opc-ua-laser-monitoring/
    ├── README.md, LICENSE
    ├── .claude/CLAUDE.md
    ├── banc-usine/      simulateur + Toxiproxy (compose `olm-banc`)
    ├── app/             l'application (compose `olm-app`)
    │   ├── collector/   Node.js, node-opcua, nodes.json
    │   ├── db/          comptes (init/), migrations/, migrate.sh
    │   ├── backup/      backup.sh, dumps/
    │   ├── tools/       browse.js, nodes.js, output/
    │   ├── api/         Express, lecture seule
    │   └── front/       React, Vite, Tailwind, servi par Nginx
    └── proxy/           reverse proxy de dev (Nginx, :8080), exclu par .gitignore

- Chaque dossier a son `docker-compose.yml`. `app/` et `banc-usine/` ne partagent ni fichier ni réseau :
  le seul lien est `OPCUA_ENDPOINT`. `app/` ne contient rien de simulé : le même code tourne sur la vraie machine.
- Conteneurs nommés `mysql-olm` et `adminer-olm`.
- Documentation publique = les `README.md` (le détail technique est là, pas ici). Règles : présent, ton de
  doc technique, pas de tutoriel, chaque fait écrit une seule fois, rien de propre à mon installation, aucun
  chiffre qui change avec le temps, « Non testé » quand c'est le cas.
- `NOTE.md` : mes questions en cours, complétées seulement à ma demande, jamais publiées.

## 4. Choix techniques

| Brique | Choix |
|---|---|
| Collecteur | Node.js 22, ES modules, `node-opcua`, `mysql2`, `pino` |
| Base | MySQL 8.4, Adminer |
| API | Express 5, CommonJS, sur mon canevas : `server.js`, `db/configDb.js`, `routes/` (SQL dans les routes), `utils/handleError.js`. Pas de dotenv ni de CORS |
| Front | React + Vite, JavaScript, sur mon portfolio : Tailwind, react-router-dom, react-toastify, `fetch` dans `useEffect`. Noir et blanc ; couleurs réservées aux statuts (vert, rouge, orange très limité) |
| Front servi par | Nginx non root, conteneur séparé de l'API |
| Banc | Simulateur TRUMPF (Python), Toxiproxy |

Versions exactes épinglées partout, jamais `latest`. Suivre les correctifs trimestriels de MySQL.

## 5. Règles établies

**Machine et OPC UA**
- Lecture seule absolue : aucune écriture, aucun appel de méthode, sauf `ConditionRefresh`.
- Basic256Sha256 SignAndEncrypt uniquement, jamais l'endpoint `None`. Certificat serveur toujours approuvé à la main.
- Namespace résolu par URI (`http://trumpf.com/TRUMPF-Interfaces/`), jamais d'index en dur. Utiliser les NodeIds,
  pas les browse names ni la hiérarchie.
- Abonnements (publication 1 s), pas de polling, pas en dessous de 500 ms sans validation.
- `BadWaitingForInitialData` / `BadOutOfService` sont normaux : stockés comme statut.
- Ne jamais inventer de nœud ou de valeur : si une donnée n'existe pas dans le simulateur ou la doc TRUMPF, le dire.

**Données**
- Base décidée par moi : aucune table créée ou modifiée sans ma demande.
- Données brutes = vérité, regroupement à la lecture (API). Heures en UTC, `DATETIME(3)`.
- Un compte MySQL par usage (`collector` INSERT, `api_ro` SELECT, `backup`, `adminer`) ; `root` seulement dans le conteneur.
- Pas de tampon : données perdues si MySQL est arrêté (choix de simplicité).
- Alarmes : `active=1, retain=1` = activation ; `active=0` = désactivation ; `active=1, retain=0` = message ponctuel.

**Réseau et sécurité**
- MySQL jamais publié. Tous les ports publiés sur `127.0.0.1`. Adminer jamais sur Internet.
- API et front réunis par un reverse proxy HTTP (`/api`, `/health` → API ; le reste → front). En production,
  c'est le proxy ou le tunnel du serveur ; HTTPS et protection d'accès sont assurés en amont.
- Conteneurs durcis : non root, lecture seule, `cap_drop: ALL`, `no-new-privileges`, logs limités.
- Le certificat client du collecteur et sa clé ne sont jamais publiés.

**Ce que je ne fais jamais**
- Écrire le modèle de la machine, ou ce qui l'identifie, dans un fichier du projet.
- Utiliser, demander ou stocker un mot de passe, un code d'authentification ou un token de l'utilisateur.
- Ajouter Siemens, Grafana, Appsmith, InfluxDB, TimescaleDB, n8n ou un ORM sans demande.

## 6. Déploiement par une IA

Même code `app/` sur tous les sites. Démo : `banc-usine/` + `app/`. Machine réelle : `app/` seul.
L'infrastructure du serveur (système, accès, tunnel, proxy) n'est pas décrite ici et ne doit pas l'être.

**Règles**
- L'accès au serveur est configuré par l'utilisateur. L'IA utilise uniquement la connexion qu'il fournit (clé SSH).
  Elle ne saisit, ne demande et ne stocke jamais de mot de passe, de code d'authentification ou de token.
- Toute commande `sudo` est lancée par l'utilisateur : l'IA lui donne la commande exacte. Le reste passe sans
  `sudo` (utilisateur dans le groupe `docker`).
- Les mots de passe des `.env` sont générés sur le serveur (`openssl rand`), jamais affichés ni copiés ailleurs.
- Une étape à la fois : annoncer chaque commande avant de la lancer, vérifier son résultat avant la suivante.

**Commandes** (depuis la racine du dépôt cloné sur le serveur). Non testées sous Linux.

```bash
# 0. Une fois, par l'utilisateur (sudo) : accès à Docker sans sudo, puis reconnexion
sudo usermod -aG docker $USER

# 1. Banc (démo uniquement)
cd banc-usine && cp .env.example .env
docker network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}'   # Linux : valeur à mettre dans OPCUA_BIND_IP
docker compose up -d --build && cd ..

# 2. Application : .env et mots de passe générés, jamais affichés
cd app && cp .env.example .env
for v in ROOT COLLECTOR API_RO ADMINER BACKUP; do
  sed -i "s|^MYSQL_${v}_PASSWORD=.*|MYSQL_${v}_PASSWORD=$(openssl rand -hex 24)|" .env
done
# Renseigner OPCUA_ENDPOINT et MACHINE_ID (et le compte OPC UA si nécessaire)

# 3. Droits de la sauvegarde (Linux), sans sudo
mkdir -p backup/dumps
docker run --rm -v "$PWD/backup/dumps:/d" alpine:3.24.4 chown 999:999 /d

# 4. Démarrage, tables, certificat du serveur OPC UA
docker compose up -d --build
docker compose exec mysql sh /db/migrate.sh
docker compose run --rm collector ls pki/rejected
docker compose run --rm collector sh -c "mv pki/rejected/*<empreinte>*.pem pki/trusted/certs/"

# 5. Vérifications
docker compose logs collector | grep connected
curl -s http://127.0.0.1:<API_PORT>/health
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:<FRONT_PORT>/
docker compose ps        # colonne PORTS : rien sur 0.0.0.0 (idem dans banc-usine/)
docker compose logs backup
```

Exposition : reverse proxy ou tunnel, `/api` et `/health` → `API_PORT`, le reste → `FRONT_PORT`.
HTTPS et contrôle d'accès en amont : l'API n'a pas d'authentification.

**Machine réelle** : faire activer l'option OPC UA par TRUMPF ; demander endpoint, port, signal packages, compte,
procédure d'approbation du certificat client. Puis `browse` → `nodes.js` → `collector/nodes.json`, et approbation
des certificats des deux côtés (`app/collector/README.md`).

## 7. Points ouverts

- Pas d'authentification dans l'API : la démo est publique par choix (données simulées).
- Requêtes non bornées : rapport sans limite de période, `/api/live` qui parcourt toute la table. Laissé tel quel
  pour l'instant (audience restreinte) ; à traiter si besoin : limite de 31 jours, requêtes `live` allégées, limite de
  débit en amont sur `/api/`.
- `ConditionRefresh` répond `Good` sur le simulateur, alors que la doc TRUMPF le dit non supporté.
- Temps de tir laser (`59`) jamais fourni par le simulateur.
- Un lancement s'étend sur un trou de données (collecteur ou machine arrêtés).
- Plus tard, à ma demande seulement : table `annotations` (compte `api_rw`), `program_runs` si la lecture devient lente.
