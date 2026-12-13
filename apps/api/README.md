# api

All business logic of Matchima.org (NestJS + Fastify): the Need state machine, donations and slips (the platform
never holds money, C5), proofs, accounts, the audit log, LINE notifications through an outbox, and the cron jobs.
The web app is its only client.

|        |                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------- |
| stack  | NestJS 11 · Fastify · Prisma 6 · PostgreSQL 16                                                                            |
| port   | 4000 in dev · Terra: 2261 → 4000 (`infra/projects/matchima/` in the burapha umbrella); not public in preview              |
| health | `GET /health` → 200 · `/health/live` · `/health/ready` (database) — in every `SITE_MODE`                                  |
| env    | names in `.env.example`; production values only on the box. `SITE_MODE=preview` refuses every write (`docs/DEPLOY.md` §T) |

## Commands

From the repository root:

|                         |                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| dev                     | `pnpm dev` (needs `docker compose -f compose.dev.yml up -d` and `apps/api/.env`)                                                                                                           |
| lint · typecheck · test | `pnpm --filter @matchima/api lint` · `… typecheck` · `… test` (Jest: unit + integration on `TEST_DATABASE_URL`)                                                                            |
| migrations              | `pnpm --filter @matchima/api db:deploy` (local) · production: `npx prisma migrate deploy` in the image, run by core v2 with `migrate=1` after a backup — the image never migrates on start |
| seed (local only)       | `pnpm db:seed`                                                                                                                                                                             |
| build                   | `pnpm --filter @matchima/api build`                                                                                                                                                        |
| image                   | `docker build -f apps/api/Dockerfile --target prod -t matchima-api .` (targets `dev` and `prod`)                                                                                           |
