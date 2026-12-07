# Build from the repo root so shared/ is in the context:
#   docker build -f server/Dockerfile -t mesh-api .
FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY shared /app/shared
COPY server/src ./src

RUN mkdir -p /data && chown node:node /data
USER node

ENV PORT=8080 STATE_FILE=/data/state.json REGISTRY_DB=/data/registry.db
EXPOSE 8080
VOLUME /data

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:8080/api/health > /dev/null || exit 1

# Node runs the TypeScript sources directly (native type stripping).
CMD ["node", "src/index.ts"]
