# opc-ua-laser-monitoring

> **Démo en ligne** (disponible au 29/11/2026) : [https://olm.pouget-p.com](https://olm.pouget-p.com), avec les données simulées du banc.

Historique et consultation des données d'une machine laser TRUMPF, à partir de son interface OPC UA.

Une machine laser TRUMPF équipée de l'option OPC UA publie en continu son état, les programmes qu'elle exécute et ses alarmes. Ce projet s'abonne à ces données, les conserve brutes dans une base MySQL et les présente dans une interface web : l'état de la machine à l'instant T, tout ce qu'elle a envoyé, et le bilan d'un programme sur une période. Il sert au suivi de la qualité, à l'analyse de la production et à la maintenance.

L'accès à la machine est strictement en lecture : aucune écriture de variable, aucun appel de méthode, à l'exception de `ConditionRefresh`.

Le projet est développé et testé contre le simulateur officiel TRUMPF. Non testé sur une machine réelle.

## Contenu

| Dossier | Rôle | Détails |
| --- | --- | --- |
| `app/` | L'application : collecteur OPC UA, base MySQL, sauvegarde, API, interface web. Le même code tourne avec le simulateur et avec une machine TRUMPF | [app/README.md](app/README.md) |
| `banc-usine/` | Banc de développement et de tests : simulateur officiel TRUMPF derrière un proxy de pannes réseau. Jamais utilisé avec une machine | [banc-usine/README.md](banc-usine/README.md) |

Les deux dossiers sont indépendants. Chacun a son propre `docker-compose.yml`, et ils ne partagent ni fichier ni réseau : `app/` joint le simulateur comme une machine, par l'adresse et le port de `OPCUA_ENDPOINT`.

```
banc-usine/                                     app/
simulateur ─▶ Toxiproxy ─▶ :50000 ◀── OPC UA ── collector ─▶ mysql ◀── backup, adminer
                                                               ▲
                                                              api ◀──┐
                                                                     ├── reverse proxy ◀── navigateur
                                                            front ◀──┘
```

## Interface web

| Page | Contenu |
| --- | --- |
| En cours | État de la machine à l'instant T : programme, temps, ordre de fabrication, mode, sécurité, alarmes actives, état du collecteur |
| Historique | Toutes les lignes reçues : signaux, alarmes, états du collecteur |
| Programmes | Un programme sur une période : lancements, temps cumulés, arrêts, alarmes |

## Stack

| Brique | Technologie |
| --- | --- |
| Collecteur | Node.js, `node-opcua`, Basic256Sha256 SignAndEncrypt |
| Base | MySQL, Adminer |
| API | Express |
| Interface | React, Vite, Tailwind, servie par Nginx |
| Banc | Serveur de démo TRUMPF (Python), Toxiproxy |

Tout tourne dans Docker. Les versions des images et des paquets sont épinglées.

## Démarrage avec le simulateur

1. Démarrer le banc : [banc-usine/README.md](banc-usine/README.md#démarrer-et-arrêter).
2. Démarrer l'application et approuver le certificat du simulateur : [app/README.md](app/README.md#premier-démarrage).
3. Placer un reverse proxy devant l'API et le front : [app/README.md](app/README.md#architecture).

Les données du simulateur sont des enregistrements TRUMPF de 2021, rejoués en boucle : elles servent à tester la chaîne, pas à décrire une machine.

## Avec une machine TRUMPF

Seul `app/` est utilisé, avec l'interface OPC UA de la machine activée par TRUMPF : [app/README.md](app/README.md#avec-une-machine-trumpf).

## Licence

MIT : voir [LICENSE](LICENSE). Le simulateur TRUMPF, téléchargé par le banc au build, est publié par TRUMPF sous sa propre licence MIT.
