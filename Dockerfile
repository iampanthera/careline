FROM node:22-bookworm-slim AS base
WORKDIR /clinic
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get -o Acquire::Retries=3 update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM base AS deps
RUN --mount=type=cache,target=/root/.npm npm ci --no-fund --no-audit
COPY tsconfig.base.json ./

FROM deps AS api-build
COPY apps/api apps/api
RUN npm run generate && npm run build -w @clinic/api

FROM base AS api
ENV NODE_ENV=production
COPY apps/api/prisma apps/api/prisma
RUN --mount=type=cache,target=/root/.npm npm ci -w @clinic/api --omit=dev --no-audit --no-fund && npm run generate
COPY --from=api-build /clinic/apps/api/dist apps/api/dist
WORKDIR /clinic/apps/api
USER node
EXPOSE 3001
CMD ["sh", "-ec", "npm run migrate; if [ \"$SEED_DEMO\" = true ]; then npm run seed; fi; exec node dist/main.js"]

FROM deps AS web-build
COPY apps/web apps/web
RUN npm run build -w @clinic/web

FROM node:22-bookworm-slim AS web
WORKDIR /clinic
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=web-build --chown=node:node /clinic/apps/web/.next/standalone ./
COPY --from=web-build /clinic/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node","apps/web/server.js"]
