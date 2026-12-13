# syntax=docker/dockerfile:1
# Platform Standard v1: one Dockerfile, targets `dev` and `prod`. Build from the repository root:
#   docker build -f apps/web/Dockerfile --target prod --build-arg SITE_MODE=preview -t matchima-web .
#   docker build -f apps/web/Dockerfile --target dev  -t matchima-web:dev .
# SITE_MODE and NEXT_PUBLIC_* are read at build time by statically rendered pages, so build the image with the
# same values it runs with. Logs go to stdout. No wget/curl in the image: the health check uses node.
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN npm i -g pnpm@11.20.0
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @matchima/web...

FROM deps AS dev
COPY packages/shared packages/shared
COPY docs/design-system/tokens.json docs/design-system/tokens.json
COPY apps/web apps/web
RUN pnpm --filter @matchima/shared build && chown -R node:node /repo
USER node
ENV PORT=3000
EXPOSE 3000
CMD ["sh", "-c", "pnpm --filter @matchima/web exec next dev -H 0.0.0.0 -p $PORT"]

FROM deps AS build
ARG SITE_MODE=live
ARG NEXT_PUBLIC_SITE_URL=https://matchima.org
ARG NEXT_PUBLIC_LIFF_ID=
ARG NEXT_PUBLIC_LINE_OA_URL=
ENV SITE_MODE=$SITE_MODE NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_LIFF_ID=$NEXT_PUBLIC_LIFF_ID \
    NEXT_PUBLIC_LINE_OA_URL=$NEXT_PUBLIC_LINE_OA_URL NEXT_OUTPUT=standalone NODE_ENV=production
COPY packages/shared packages/shared
COPY docs/design-system/tokens.json docs/design-system/tokens.json
COPY apps/web apps/web
RUN pnpm --filter @matchima/shared build && pnpm --filter @matchima/web build

FROM node:22-bookworm-slim AS prod
ARG SITE_MODE=live
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1 SITE_MODE=$SITE_MODE
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
