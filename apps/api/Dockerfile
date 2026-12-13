# syntax=docker/dockerfile:1
# Platform Standard v1: one Dockerfile, targets `dev` and `prod`. Build from the repository root:
#   docker build -f apps/api/Dockerfile --target prod -t matchima-api .
#   docker build -f apps/api/Dockerfile --target dev  -t matchima-api:dev .
# The prod image does NOT migrate on start: migrations run as a separate step (core v2 `migrate=1`, with a backup
# first): `npx prisma migrate deploy` inside this image (the prisma CLI is a runtime dependency, pinned, so npx never
# downloads another version). Logs go to stdout. The health check uses node (no curl).
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN npm i -g pnpm@11.20.0 && apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @matchima/api...

FROM deps AS dev
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @matchima/shared build && pnpm --filter @matchima/api exec prisma generate && chown -R node:node /repo
USER node
ENV PORT=4000
EXPOSE 4000
CMD ["pnpm", "--filter", "@matchima/api", "dev"]

FROM deps AS build
COPY packages/shared packages/shared
COPY apps/api apps/api
# `pnpm deploy --legacy` links the workspace package back into /repo: replace the link with a real copy.
RUN pnpm --filter @matchima/shared build && pnpm --filter @matchima/api build \
 && pnpm deploy --filter @matchima/api --prod --legacy /out \
 && rm /out/node_modules/@matchima/shared && mkdir -p /out/node_modules/@matchima/shared \
 && cp -r packages/shared/package.json packages/shared/dist /out/node_modules/@matchima/shared/ \
 && cp -r apps/api/dist apps/api/prisma /out/ \
 && cd /out && ./node_modules/.bin/prisma generate

FROM node:22-bookworm-slim AS prod
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=4000
WORKDIR /app
COPY --from=build --chown=node:node /out /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
