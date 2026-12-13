# syntax=docker/dockerfile:1

# ---- Install all dependencies (needed to build the client) ----
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci

# ---- Build the React client ----
FROM deps AS build
COPY client client
RUN npm run build -w client

# ---- Server production dependencies only ----
FROM node:26-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server && npm cache clean --force

# ---- Runtime image ----
FROM node:26-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    CLIENT_DIST=/app/client/dist \
    UPLOAD_DIR=/app/uploads
WORKDIR /app

COPY --from=prod-deps /app ./
COPY server/src server/src
COPY server/migrations server/migrations
COPY server/seed/seed.js server/seed/data.js server/seed/
COPY server/seed/images server/seed/images
COPY --from=build /app/client/dist client/dist

# Uploaded product images live in a volume mounted here.
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1

CMD ["node", "server/src/start.js"]
