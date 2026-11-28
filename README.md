# Sahadhammika (สหธรรมิก)

Sangha Needs Board — a Buddhist giving platform for Thailand. Verified temples post specific needs; donors give
any amount **directly to the temple's (or a partner foundation's) bank account**; the temple uploads proof; a Need
closes only with proof. **The platform never holds or moves money.**

- Product spec: [`docs/PRD.md`](docs/PRD.md) · Rules for developers: [`CLAUDE.md`](CLAUDE.md)
- Screens: [`docs/design/`](docs/design/README.md) · Design system: [`docs/design-system/`](docs/design-system/README.md)
- Status: [`docs/STATUS.md`](docs/STATUS.md) · Open questions for the PO: [`docs/DECISIONS_PENDING.md`](docs/DECISIONS_PENDING.md)
- Deploy: [`docs/DEPLOY.md`](docs/DEPLOY.md) · Security: [`docs/SECURITY.md`](docs/SECURITY.md) · Data model: [`docs/ERD.md`](docs/ERD.md)

## Architecture

```mermaid
flowchart LR
  subgraph Users
    D[Donor<br/>browser / LINE]
    S[Monk · Steward · Abbot<br/>LINE LIFF]
    V[Verifier<br/>desktop browser]
  end
  subgraph web["apps/web — Next.js (Vercel)"]
    P[Public pages<br/>/ /needs /temples]
    L[LIFF pages<br/>/liff/*]
    A[Verifier console<br/>/admin/*]
    B[BFF proxies<br/>/bff · /bff-admin<br/>httpOnly cookies + CSRF]
  end
  subgraph api["apps/api — NestJS + Fastify (Railway, Singapore)"]
    SM[Need state machine<br/>+ AuditLog]
    DN[Slips & donations<br/>SlipVerifier port]
    OB[Notification outbox<br/>+ jobs]
  end
  DB[(PostgreSQL<br/>Neon)]
  R2[(Cloudflare R2<br/>public + private buckets)]
  LINE[LINE Login / LIFF<br/>Messaging API]
  BANK[[Donor's own bank app<br/>→ temple account]]

  D --> P & B
  S --> L --> B
  V --> A --> B
  B -->|Bearer JWT| api
  P -->|server fetch| api
  api --> DB
  api --> R2
  OB --> LINE
  L -.LIFF SDK.-> LINE
  D -. pays by QR .-> BANK
```

- `packages/shared` — Zod schemas, enums, view types and copy rules used by both apps (never duplicated).
- Business logic lives only in the api. The web app never talks to the database.
- Append-only tables (`Donation`, `Proof`, `AuditLog`, `VerificationDecision`) are enforced by DB triggers.

## Run locally

Requirements: Node 22+, pnpm 11 (`corepack enable`), Docker.

```bash
git clone https://github.com/sahadhammika/sahadhammika.git && cd sahadhammika
pnpm install

# Postgres 16 (+ test database) and S3-compatible storage (SeaweedFS on :9100)
docker compose up -d

cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

pnpm --filter @sahadhammika/shared build
pnpm --filter @sahadhammika/api db:deploy   # apply migrations
pnpm db:seed                                 # demo temples, Needs, donations, users

pnpm dev                                     # api :4000, web :3000
```

Open:

| URL                               | What                                                                                                                                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| http://localhost:3000             | Donor web (home, Needs, give flow)                                                                                                                                                             |
| http://localhost:3000/dev/login   | Sign in as any seeded user (fake LINE login; local only)                                                                                                                                       |
| http://localhost:3000/liff        | LIFF screens (sign in as `seed-t1-monk`, `seed-t1-abbot`, `seed-t1-steward` …)                                                                                                                 |
| http://localhost:3000/admin/login | Verifier console: `verifier-a@example.test` or `verifier-b@example.test`, password `local-dev-only-password`, TOTP secret `KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD` (add it to any authenticator app) |
| http://localhost:4000/docs        | API reference (Swagger, off in production)                                                                                                                                                     |

Fake slips: the local slip reader takes values from the file name, e.g. `slip_amt-300.00_ref-ABC123.png`
(300 baht, reference ABC123). A name without `amt-` goes to the manual review queue.

## Scripts

| Command                                                              | What it does                                                                 |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`                                                           | api + web in watch mode                                                      |
| `pnpm lint` · `pnpm typecheck` · `pnpm test`                         | All packages (Turborepo). api integration tests need `TEST_DATABASE_URL`     |
| `pnpm format` · `pnpm format:check`                                  | Prettier                                                                     |
| `pnpm build`                                                         | Production builds                                                            |
| `pnpm e2e`                                                           | Playwright against a running `pnpm dev` (screenshots to `docs/screenshots/`) |
| `pnpm screenshots`                                                   | Only the screenshot + accessibility pass                                     |
| `pnpm db:seed`                                                       | Seed demo data (skips if already seeded)                                     |
| `pnpm --filter @sahadhammika/api db:deploy`                          | Apply migrations (safe, never drops data)                                    |
| `pnpm db:reset`                                                      | **Drops** the local database and re-seeds. Local only                        |
| `pnpm --filter @sahadhammika/api admin:create -- --email … --name …` | Create a Verifier (password from `ADMIN_PASSWORD`; prints the TOTP URI)      |
| `pnpm richmenu:build` · `pnpm richmenu:deploy`                       | Render and upload the two LINE rich menus                                    |
| `pnpm tokens` · `pnpm erd`                                           | Regenerate Tailwind tokens from `tokens.json` / the ERD doc                  |

## Environment variables

Every variable, with production values, is in [`docs/DEPLOY.md`](docs/DEPLOY.md#environment-variables). Local
defaults are in `apps/api/.env.example` and `apps/web/.env.example` and work with `docker-compose.yml` as they are.
The most important switches:

| Variable                                              | Local                            | Production                             |
| ----------------------------------------------------- | -------------------------------- | -------------------------------------- |
| `AUTH_PROVIDER` (api) / `NEXT_PUBLIC_AUTH_MODE` (web) | `fake`                           | `line` (fake is refused in production) |
| `NOTIFIER`                                            | `fake` (messages kept in memory) | `line` + `LINE_CHANNEL_ACCESS_TOKEN`   |
| `STORAGE_DRIVER`                                      | `s3` (SeaweedFS)                 | `s3` (Cloudflare R2)                   |
| `SLIP_VERIFIER`                                       | `fake`                           | provider not chosen yet (PO decision)  |

## Repository layout

```
apps/api        NestJS api: modules/{auth,needs,sangha,donations,documents,admin,notifications,privacy,public,jobs}
apps/web        Next.js: app/{(public pages),liff,admin,bff,bff-admin}, components, i18n (Thai copy), e2e (Playwright)
packages/shared Zod schemas, enums, views, rich menu layout, KPI targets
docs            PRD, design hand-off, decisions, security, deploy, status, screenshots
assets/brand    Logo, favicon, LINE OA icon
```
