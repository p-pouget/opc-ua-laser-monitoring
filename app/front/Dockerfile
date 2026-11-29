# Étape 1 : compilation (dist/)
FROM node:22.23.4-bookworm-slim AS build

WORKDIR /front
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src src
RUN npm run build

# Étape 2 : Nginx non root sert les fichiers compilés
FROM nginxinc/nginx-unprivileged:1.30.6-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /front/dist /usr/share/nginx/html
