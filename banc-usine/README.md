# banc-usine

Banc de test sans machine : le simulateur officiel TRUMPF (`MachineDemoServer`, Python), derrière Toxiproxy. Il sert à développer et tester `app/`. Il ne contient aucun code applicatif et n'est jamais utilisé avec une machine.

```
[ simulator ] --olm-banc-net-- [ toxiproxy ] --> port OPC UA publié sur l'hôte (50000)
                                             --> API d'admin 127.0.0.1:8474
```

L'application (`app/`) le joint comme une machine TRUMPF, par l'adresse et le port publiés : `opc.tcp://host.docker.internal:50000`.

## Démarrer et arrêter

```bash
cp .env.example .env
docker compose up -d --build
docker compose down
```

Le réseau `olm-banc-net` est créé par `docker compose up`. Le banc et `app/` démarrent dans n'importe quel ordre.

| Variable de `.env` | Rôle |
|---|---|
| `SIM_PLAY_SPEED_FACTOR` | Vitesse du rejeu, `1` = temps réel. Plus vite, des changements rapides risquent d'être regroupés à la collecte et les durées faussées |
| `SIM_RECORD_FILE` | Enregistrement rejoué : `recordTruLaserCenter.json` (par défaut) ou `recordTruLaser.json` |
| `OPCUA_BIND_IP` | Adresse de l'hôte où publier le port 50000, `127.0.0.1` par défaut |

## Le simulateur

Serveur de démo officiel TRUMPF ([TRUMPF-IoT/OpcUaMachineTools](https://github.com/TRUMPF-IoT/OpcUaMachineTools), dossier `MachineDemoServer/Python`, licence MIT), téléchargé à un commit épinglé lors du build.

Il **rejoue en boucle des enregistrements de mars 2021** (TruLaser 2D et TruLaser Center). Il sert à tester la chaîne de collecte, pas à tirer des conclusions sur une machine : toute donnée issue du banc est simulée.

Différences avec une machine TRUMPF, d'après la doc TRUMPF :
- Il accepte n'importe quel certificat client, alors qu'une machine TRUMPF les contrôle strictement.
- Il expose aussi un endpoint `None`, sans chiffrement, que l'application n'utilise jamais.
- Il ne supporte pas `ConditionRefresh`.
- Après son démarrage, les nœuds renvoient `BadWaitingForInitialData` jusqu'aux premières données du rejeu (environ 5 minutes à vitesse 1). Ce statut est attendu et enregistré comme tel.

Il utilise le certificat de démo public fourni par TRUMPF, acceptable ici puisque le simulateur n'est pas accessible depuis Internet et ne contient que des données de démo. Ce certificat expire en mars 2031. Il ne contient que le nom `ServerHost`, pas l'adresse utilisée pour le joindre.

## Toxiproxy

Proxy TCP placé entre l'application et le simulateur, pour provoquer des pannes réseau à la demande. Il transmet les octets sans les lire : le chiffrement OPC UA reste de bout en bout. Le simulateur ne publie aucun port, tout passe par lui.

```bash
# Couper la « machine »
curl -X POST http://127.0.0.1:8474/proxies/trumpf_opcua -d '{"enabled":false}'
# La rétablir
curl -X POST http://127.0.0.1:8474/proxies/trumpf_opcua -d '{"enabled":true}'
# Voir l'état
curl http://127.0.0.1:8474/proxies/trumpf_opcua
```

Testés une fois avec le collecteur, sans script rejouable : coupure, trou noir (serveur muet), redémarrage du simulateur, nœud inexistant. La latence n'est pas testée.

## Exposition

Le banc ne doit jamais être accessible depuis Internet, ni par l'API d'admin de Toxiproxy (8474), ni par le port OPC UA (50000).

## Sous Linux

Un conteneur ne joint pas un port publié sur `127.0.0.1` de l'hôte : régler `OPCUA_BIND_IP` sur l'adresse de la passerelle Docker. Non testé.
