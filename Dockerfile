# Pet Health Record: TanStack Start app with Prisma and PostgreSQL.
# Build:  docker compose build      Run:  docker compose up -d
ARG NODE_IMAGE=node:22-bookworm-slim

# ---- build: install everything, generate the Prisma client, build the app ----
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false
COPY package.json package-lock.json ./
# An optional build secret "ca" adds a corporate CA bundle for npm and Prisma downloads.
RUN --mount=type=secret,id=ca,required=false \
    if [ -s /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca NPM_CONFIG_CAFILE=/run/secrets/ca; fi; \
    npm ci
COPY . .
RUN --mount=type=secret,id=ca,required=false \
    if [ -s /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    npx prisma generate && npm run build && npm prune --omit=dev

# ---- runtime: production dependencies, built output, migrations ----
FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0 UPLOAD_DIR=/data/uploads
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json prisma.config.ts server.mjs docker-entrypoint.sh ./
COPY --chown=node:node prisma ./prisma
RUN mkdir -p /data/uploads && chown -R node:node /data && chmod +x docker-entrypoint.sh
USER node
EXPOSE 3000
VOLUME ["/data/uploads"]
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["./docker-entrypoint.sh"]
