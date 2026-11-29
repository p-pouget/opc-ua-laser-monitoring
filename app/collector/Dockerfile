FROM node:22.23.4-bookworm-slim

WORKDIR /app
COPY collector/package.json collector/package-lock.json ./
RUN npm ci --omit=dev

COPY collector/src collector/src
COPY collector/nodes.json collector/
COPY tools/browse.js tools/nodes.js tools/

# Le volume pki hérite de ce propriétaire à sa création.
RUN mkdir pki && chown node:node pki
USER node

CMD ["node", "collector/src/index.js"]
