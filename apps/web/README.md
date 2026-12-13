# web

The whole Matchima.org site (Next.js App Router): learning pages (หอไตร, ปริยัติ, ปฏิบัติ, ปฏิเวธ, ถาม AI, search),
the giving section under `/giving`, LIFF pages under `/liff`, accounts (`/me`) and the admin under `/admin`. It never
touches the database: every read and write goes to the api (server side `API_URL`, browser through `/bff/*`).

|        |                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------- |
| stack  | Next.js 15 · React 19 · Tailwind                                                                                          |
| port   | 3000 in dev · Terra: 2260 → 3000 (`infra/projects/matchima/` in the burapha umbrella)                                     |
| health | `GET /health` → 200 (also `/healthz`), in every `SITE_MODE`                                                               |
| env    | names in `.env.example`; production values only on the box. `SITE_MODE=preview` = read-only preview (`docs/DEPLOY.md` §T) |

## Commands

From the repository root:

|                         |                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| dev                     | `pnpm dev` (web :3000 + api :4000; needs `docker compose -f compose.dev.yml up -d`)                                            |
| lint · typecheck · test | `pnpm --filter @matchima/web lint` · `… typecheck` · `… test` (Vitest)                                                         |
| e2e                     | `pnpm --filter @matchima/web e2e` (against `pnpm dev`) · `… e2e:preview` (starts its own preview server on :3100)              |
| build                   | `pnpm --filter @matchima/web build`                                                                                            |
| image                   | `docker build -f apps/web/Dockerfile --target prod --build-arg SITE_MODE=preview -t matchima-web .` (targets `dev` and `prod`) |
