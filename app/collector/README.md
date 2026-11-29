# collector

Collecteur Node.js : abonnement OPC UA aux signaux et aux alarmes de la machine, écriture de tout ce qui est reçu dans MySQL.

**Lecture seule** : aucune écriture de variable, aucun appel de méthode, à l'exception de `ConditionRefresh` (relecture des alarmes actives, ignorée si le serveur ne la supporte pas).

Les commandes se lancent depuis `app/`.

## Fichiers

| Fichier                             | Rôle                                                                                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/opcua.js`                      | Connexion sécurisée, certificats, résolution du namespace TRUMPF. Partagé avec `tools/browse.js`                                                                                            |
| `src/index.js`                      | Abonnements, alarmes, reconnexion                                                                                                                                                           |
| `src/values.js`                     | Décodage des structures TRUMPF, choix de la colonne selon le type                                                                                                                           |
| `src/db.js`                         | Écriture en base                                                                                                                                                                            |
| `nodes.json`                        | Signaux suivis                                                                                                                                                                              |
| `package.json`, `package-lock.json` | Dépendances : `mysql2`, `node-opcua`, `pino` (avec leurs dépendances, versions et empreintes figées par le lock, installés depuis le registre npm au build de l'image) |

## Données collectées

| Donnée             | Source                                                                                                   | Table                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Signaux            | Les nœuds de `nodes.json`, par abonnement (publication toutes les secondes, échantillonnage à 500 ms) | `signal_values`, une ligne par changement           |
| Alarmes            | Événements Alarms & Conditions du nœud TRUMPF `179`                                                      | `alarm_events`                                      |
| État du collecteur | `connected`, ou `disconnected` avec la raison                                                            | `collector_status`, une ligne par changement d'état |

Heures en UTC. Chaque ligne porte l'heure de réception par le collecteur ; les signaux portent aussi l'heure source, l'heure serveur et le status code OPC UA, les alarmes l'heure source. `collector_status` distingue une machine arrêtée d'une absence de données.

## nodes.json

```json
{ "nodeId": "32", "name": "Machine/PartProgram/Name" }
```

- `nodeId` : identifiant TRUMPF du nœud. L'index de namespace est résolu à chaque connexion depuis l'URI `http://trumpf.com/TRUMPF-Interfaces/` (`32` devient par exemple `ns=2;s=32`), jamais écrit en dur.
- `name` : libellé enregistré dans `signal_values`.

La liste des nœuds suivis, et donc leur nombre, est celle de ce fichier. Elle est générée par `tools/nodes.js` depuis un export de `tools/browse.js` sur le serveur (voir [tools/README.md](../tools/README.md)), puis ajustée à la main si besoin. Un nœud absent du serveur est loggé une fois, le collecteur continue. Le nœud des alarmes (`179`) est défini dans `src/index.js`, car il est lu comme une source d'événements.

Le fichier est copié dans l'image : toute modification demande `docker compose up -d --build`.

## Connexion

- Mode **Basic256Sha256 SignAndEncrypt** uniquement. L'endpoint `None` n'est jamais utilisé.
- Adresse : `OPCUA_ENDPOINT` dans `app/.env`. Le collecteur ouvre la connexion et la garde ; le serveur envoie les changements sur cette connexion.
- Compte OPC UA : `OPCUA_USERNAME` et `OPCUA_PASSWORD`, vides pour une connexion anonyme.

Sur le banc, le chemin est le suivant :

```
collecteur (olm-app-net) → hôte:50000 → Toxiproxy → simulateur:50000
```

`host.docker.internal` désigne l'hôte Docker, où le banc publie le port 50000. Toxiproxy transmet les octets sans les lire : le chiffrement OPC UA reste de bout en bout.

Pour une machine hors de Docker, il suffit que l'hôte Docker joigne son adresse et son port (route, pare-feu). Non testé.

## Certificats

La connexion Basic256Sha256 utilise deux certificats : celui du collecteur et celui du serveur OPC UA. Chaque côté refuse le certificat de l'autre tant qu'il ne l'a pas approuvé. Les approbations sont faites une seule fois.

|                                                      | Simulateur                                            | Machine TRUMPF                            |
| ---------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------- |
| Certificat du collecteur                             | Créé automatiquement au premier démarrage             | Créé automatiquement au premier démarrage |
| Approbation côté application (certificat du serveur) | Manuelle, une fois                                    | Manuelle, une fois                        |
| Approbation côté machine (certificat du collecteur)  | Aucune : le simulateur accepte tout certificat client | Selon la procédure définie par TRUMPF     |

### Premier démarrage

Au premier `docker compose up -d --build`, le volume `olm-app_pki` est vide :

1. Le collecteur génère son certificat et sa clé privée dans le volume.
2. Il se connecte. Le serveur présente son certificat, inconnu du collecteur : la connexion est refusée avec `BadCertificateUntrusted` et le certificat du serveur est placé dans `pki/rejected/`.
3. Le collecteur réessaie toutes les 30 secondes au plus.
4. Dès que les approbations requises sont faites, la connexion s'établit, sans redémarrage.

### Approbation côté application

Le certificat du serveur n'est jamais accepté automatiquement. Les certificats refusés sont listés avec leur empreinte dans le nom du fichier :

```bash
docker compose run --rm collector ls pki/rejected
```

Après vérification de l'empreinte (à obtenir de TRUMPF pour une machine TRUMPF), le certificat est approuvé en remplaçant `<empreinte>` :

```bash
docker compose run --rm collector sh -c "mv pki/rejected/*<empreinte>*.pem pki/trusted/certs/"
```

### Approbation côté machine

Avec une machine TRUMPF uniquement, pas avec le simulateur. D'après la documentation TRUMPF, la machine contrôle strictement les certificats clients (non vérifié). Le certificat du collecteur y est approuvé selon la procédure définie par TRUMPF.

Le certificat à transmettre, sans la clé privée, s'extrait dans le dossier courant :

```bash
docker compose run --rm -v "$PWD:/out" collector cp pki/own/certs/client_certificate.pem /out/
```

Non testé. Sous Linux, le conteneur écrit avec l'uid 1000 (utilisateur `node`) et doit avoir le droit d'écrire dans le dossier courant.

Points à obtenir de TRUMPF : procédure d'approbation et mode de transmission du certificat client, exigences sur son contenu, empreinte du certificat de la machine, endpoint et port, compte utilisateur éventuel, signal packages inclus.

### Certificat du collecteur

Généré par `src/opcua.js` s'il est absent du volume : auto-signé, valable 10 ans, URI `urn:olm:collector`, sujet `/CN=opc-ua-laser-monitoring`. Si TRUMPF impose une autre URI ou un autre sujet, les modifier dans `src/opcua.js` et régénérer le certificat.

`tools/browse.js` utilise le même volume, donc le même certificat et les mêmes approbations.

### Emplacement et conservation

Dans le volume Docker `olm-app_pki`, monté sur `/app/pki`, jamais dans le dossier du projet :

```
/app/pki/
├── own/certs/client_certificate.pem   certificat du collecteur
├── own/private/                       clé privée du collecteur
├── trusted/certs/                     certificats serveur approuvés
└── rejected/                          certificats serveur refusés, en attente d'approbation
```

```bash
docker compose run --rm collector ls -R pki/own pki/trusted pki/rejected
```

Un rebuild, un redémarrage ou `docker compose down` conservent le volume. `docker compose down -v` le supprime : un nouveau certificat est généré au démarrage suivant et les approbations, des deux côtés, sont à refaire.

La clé privée ne doit jamais sortir du volume.

## Reconnexion

Le collecteur détecte la perte de connexion, y compris un serveur devenu muet sans fermer la connexion (keepalive de session), et réessaie avec une attente croissante de 1 à 30 secondes. À chaque reconnexion, le namespace est résolu de nouveau, tous les abonnements sont recréés et le serveur renvoie la valeur de tous les nœuds.

## Limites

- **MySQL indisponible** : le collecteur continue et logge `database write failed, data lost`. Sans tampon, les données de la coupure sont perdues et la coupure n'apparaît pas dans `collector_status`.
- **Démarrage** : le collecteur n'attend pas MySQL. S'il se connecte à la machine avant que MySQL soit prêt, les premières valeurs sont perdues jusqu'à la reconnexion suivante.
- **Lignes répétées** : chaque reconnexion enregistre une valeur par nœud de `nodes.json`, même inchangée.
- **Dates vides** : le simulateur envoie `1601-01-01T00:00:00.000Z` pour une date absente, enregistrée telle quelle.

## Conteneur

Utilisateur non root (`node`), système de fichiers en lecture seule, `cap_drop: ALL`, `no-new-privileges`. Logs JSON limités à 3 fichiers de 10 Mo : connexions, déconnexions, avertissements et erreurs, jamais les valeurs reçues :

```bash
docker compose logs -f collector
```
