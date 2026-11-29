# front

Interface React (Vite, JavaScript), en français, heures affichées en Europe/Paris. Elle appelle l'API ([api/README.md](../api/README.md)) en relatif (`/api`, `/health`), à travers le reverse proxy.

## Pages

| Page | Contenu |
| --- | --- |
| `/` — En cours | État à l'instant T, relu toutes les 2 s : programme et son état, temps, ordre de fabrication, état de la machine et mode, alarmes actives, sécurité, tôle, messages en attente, état du collecteur et heure de la dernière donnée |
| `/historique` | Quatre onglets : les 25 dernières entrées des trois tables, puis `collector_status`, `alarm_events` et `signal_values`, paginés par 25 et filtrables par période |
| `/programmes` | Un programme sur une période : synthèse (lancements, fins, temps cumulés et moyens, temps de tir laser, arrêts, alarmes), tableau des lancements, alarmes les plus fréquentes et alarmes de la période |

Une valeur sans donnée (status code OPC UA `Bad`) est affichée « non disponible ». Une date `1601-01-01`, envoyée par le serveur pour une date absente, est affichée « — ».

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `src/pages/` | `Live.jsx`, `History.jsx`, `Programs.jsx` |
| `src/components/` | `Navbar` (avec `MACHINE_ID`), `Bloc`, `Tableau`, `Statut`, `StatutChargement` |
| `src/utils/format.js` | Dates, durées, valeurs, status codes |
| `nginx.conf` | Serveur des fichiers compilés : fallback SPA, en-têtes de sécurité |
| `Dockerfile` | Compile le front avec Node, puis le fait servir par Nginx |

Dépendances : `react`, `react-dom`, `react-router-dom`, `react-toastify`, et pour la compilation `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`. Versions figées par `package-lock.json`.

## Design

Noir et blanc : fond blanc, panneaux `#F9F9F9`, bordures noires, texte secondaire `#5E5E5E`, titres en majuscules. Couleurs réservées aux statuts :

| Couleur | Usage |
| --- | --- |
| Vert | En marche, active, prête, collecteur connecté, lancement terminé |
| Rouge | Arrêt sur défaut, abandon, alarme activée, arrêt d'urgence, collecteur déconnecté |
| Orange | Arrêt opérateur, interruption, feed hold |

## Développement

Avec l'API du conteneur démarrée, depuis `app/front/` :

```bash
npm install
npm run dev
```

Le serveur de développement écoute sur http://localhost:5173 et redirige `/api` et `/health` vers `http://127.0.0.1:8082`, la valeur par défaut de `API_PORT`. Non testé.

## Conteneur

Service `front` de `app/docker-compose.yml`, image `nginxinc/nginx-unprivileged` (Nginx non root). Port publié : `FRONT_PORT` sur `127.0.0.1`. Réseau : `olm-app-net` uniquement, sans accès à la base. Système de fichiers en lecture seule (`/tmp` en mémoire pour Nginx), `cap_drop: ALL`, `no-new-privileges`, logs limités à 3 fichiers de 10 Mo.

En-têtes envoyés : `Content-Security-Policy` (scripts et ressources de la même origine uniquement), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`. Pas de `Strict-Transport-Security` : le HTTPS est assuré en amont du reverse proxy.

Toute modification du front demande `docker compose up -d --build front`.
