# Tests de sécurité

Tests menés le 2026-11-29 sur la démo publique (front + API derrière un tunnel HTTPS), du point de vue d'un visiteur
de l'application. L'infrastructure du serveur hébergeur est hors du périmètre de ce document.

Tests non destructifs : requêtes isolées, aucune attaque par saturation, aucune recherche de mot de passe.

## Résultats

### Transport

| Test | Résultat |
| --- | --- |
| Accès en `http://`, y compris sur les ports HTTP alternatifs | Redirection 301 vers `https://` |
| Versions TLS | TLS 1.3 négocié, TLS 1.2 accepté, TLS 1.0 et 1.1 refusés |

### En-têtes HTTP

| Réponse | En-têtes présents |
| --- | --- |
| Front (Nginx) | `Content-Security-Policy` (scripts de la même origine uniquement), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` |
| API (`helmet`) | `Content-Security-Policy`, `Cross-Origin-Resource-Policy: same-origin`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`. Pas de `X-Powered-By` |
| API, requête d'une autre origine | Aucun `Access-Control-Allow-Origin` : le JavaScript d'un autre site ne peut pas lire les réponses dans un navigateur |

### Surface exposée

| Test | Résultat |
| --- | --- |
| `/.env`, `/.git/config`, `/server.js`, `/package.json`, `/nginx.conf`, `/etc/passwd` | Page du front uniquement (fallback SPA), aucun fichier servi |
| `/adminer`, `/phpmyadmin` | Page du front uniquement |
| Ports de MySQL, Adminer, API, front, Toxiproxy, simulateur, SSH sur le nom de domaine | Fermés : seul le tunnel HTTPS est exposé |
| Remontée de chemin (`%2e%2e/%2e%2e/etc/passwd`) | Page du front uniquement |

### API

| Test | Résultat |
| --- | --- |
| Injection SQL dans `name` (`' OR '1'='1`) | Traité comme du texte : 0 résultat |
| Injection SQL avec délai (`'; SELECT SLEEP(5);--`) | Non exécutée : réponse en 0,1 s |
| Injection dans `page` (`1;DROP TABLE ...`) et `from` (`... UNION SELECT ...`) | Refusée : `400` avec message d'erreur explicite |
| `<script>` dans un paramètre | Renvoyé en JSON (`application/json`, `nosniff`), affiché comme texte par React : pas d'exécution |
| Méthodes `POST`, `PUT`, `DELETE`, `PATCH` | `404` : aucune écriture possible |

### Images Docker (Trivy 0.76.2, failles élevées et critiques)

| Image | Critiques | Élevées |
| --- | --- | --- |
| Front (Nginx) | 0 | 0 |
| API (Node.js, Debian) | 1, sans correctif disponible | 48, dont 15 corrigeables |
| Collecteur (Node.js, Debian) | 1, sans correctif disponible | 48, dont 15 corrigeables |

La faille critique des images Node.js (`zlib1g`, CVE-2023-45853) porte sur `minizip`, une partie de zlib que Node.js
n'utilise pas. Les failles élevées viennent des paquets de la base Debian : une reconstruction de l'image récupère les
correctifs publiés.

## Limites connues

- **Pas d'authentification** : la démo est publique par choix, les données étant simulées. L'API est en lecture seule.
- **Requêtes non bornées** : le rapport d'un programme accepte n'importe quelle période, et `/api/live` parcourt toute la
  table. Sans limite de débit en amont, un visiteur peut charger le serveur.

## Relancer le scan des images

Depuis l'hôte Docker :

```bash
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock:ro -v trivy-cache:/root/.cache \
  aquasec/trivy:0.76.2 image --severity HIGH,CRITICAL olm-app-front
```

Remplacer `olm-app-front` par `olm-app-api` ou `olm-app-collector`.
