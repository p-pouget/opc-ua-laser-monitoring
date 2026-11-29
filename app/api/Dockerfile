FROM node:22.23.4-bookworm-slim

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js ./
COPY db db
COPY routes routes
COPY utils utils

USER node

CMD ["node", "server.js"]
