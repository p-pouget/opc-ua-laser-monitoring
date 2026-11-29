# tools

## browse.js

Parcourt tout l'espace d'adresses OPC UA du serveur, en lecture seule, et l'exporte. Sert à établir la liste réelle des nœuds exposés, à vérifier `collector/nodes.json` et à rechercher un signal. Utilise la connexion et les certificats du collecteur (`collector/src/opcua.js`, volume `olm-app_pki`) : le certificat serveur doit être approuvé, voir [collector/README.md](../collector/README.md#certificats).

Depuis `app/` :

```bash
docker compose run --rm browse
```

Exports dans `tools/output/` (exclu par `.gitignore`), horodatés :

| Fichier | Usage |
| --- | --- |
| `browse-<date>.csv` | Séparateur `;`, encodage UTF-8 avec BOM, lisible dans Excel |
| `browse-<date>.json` | Valeurs complexes conservées, adapté aux comparaisons |

Colonnes : `nodeId`, `namespace`, `path`, `nodeClass`, `type`, `value`, `status`. L'objet standard `Server` (`ns=0;i=2253`) est ignoré.

Un nœud exposé mais absent de `nodes.json` n'est pas collecté. Un nœud de `nodes.json` absent du serveur est loggé une fois par le collecteur, qui continue.

## nodes.js

Génère `tools/output/nodes.json`, au format de `collector/nodes.json`, à partir d'un export JSON de `browse.js`. Ne se connecte pas au serveur.

```bash
docker compose run --rm browse node tools/nodes.js browse-<date>.json
```

Le fichier d'export est cherché dans `tools/output/`. Un `nodes.json` déjà présent dans ce dossier est remplacé.

| Champ | Source dans l'export |
| --- | --- |
| Nœuds retenus | Toutes les variables (`nodeClass` = `Variable`) du namespace `http://trumpf.com/TRUMPF-Interfaces/`, dans l'ordre de l'export |
| `nodeId` | Partie après `s=` : `ns=2;s=33` donne `33` |
| `name` | `path` sans son premier segment, le nom de la machine : `/TruLaser (L99).X0000X0000/Machine/FeedrateOverride` donne `Machine/FeedrateOverride` |

Le fichier généré n'est pas utilisé tel quel : le copier dans `collector/nodes.json`, éventuellement après en avoir retiré des nœuds, puis `docker compose up -d --build`.
