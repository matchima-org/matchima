# Deploy — Matchima MVP

Target: **web on Vercel**, **api on Railway (Singapore)**, **PostgreSQL on Neon**, **files on Cloudflare R2**, **LINE**
for login, LIFF and messages. Everything is configured through environment variables; nothing in the code is
provider-specific except the S3 API (R2 speaks it), so the api can run anywhere a Docker image runs.

> Nothing here has been run against real accounts yet (no credentials were available during the build).
> Follow the order below; each step lists what to copy into the next one.

## 0. Before you start

- A domain for the web app, e.g. `matchima.org` (web) and `api.matchima.org` (api). Not registered yet (PRD D6).
- Two people for the Verifier role (two-person rules need two different Verifiers).
- Generate secrets: `openssl rand -base64 48` (twice: `JWT_SECRET`, `ADMIN_JWT_SECRET`).

## 1. Neon (PostgreSQL)

1. Create a project in region **AWS Asia Pacific (Singapore)**, Postgres 16.
2. Create database `matchima`. Copy the **pooled** connection string with `?sslmode=require` → `DATABASE_URL`.
3. Do not create the tables yourself: the api applies migrations on every start (`prisma migrate deploy`, never destructive).
4. Never run `pnpm db:reset` or `prisma migrate reset` against Neon: it drops all data, including append-only records.

## 2. Cloudflare R2 (files)

1. Create two buckets: `matchima-public` (proof photos, need photos, receipts) and `matchima-private`
   (identity documents, medical documents, slips, passbooks).
2. Public bucket only: enable public access through a custom domain (e.g. `files.matchima.org`) or the
   `r2.dev` URL → `S3_PUBLIC_BASE_URL`. **The private bucket must never be public** (C6); it is read only through
   short-lived signed URLs issued to Verifiers.
3. Create an R2 API token with *Object Read & Write* on both buckets → `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
   Endpoint: `https://<account-id>.r2.cloudflarestorage.com` → `S3_ENDPOINT`. Region `auto`.
4. Uploads go through the api, so no browser CORS rule is needed.

## 3. LINE

You need one **LINE Login channel** (with a LIFF app) and one **Messaging API channel** (the Official Account),
under the same provider so user IDs match.

1. LINE Developers → create a Provider (e.g. "Matchima").
2. **Messaging API channel** (the OA "มัชฌิมา"): profile icon from `assets/brand/icon-line-oa-640.png`.
   - Issue a long-lived **channel access token** → `LINE_CHANNEL_ACCESS_TOKEN` (api).
   - Turn off auto-reply / greeting messages that would contradict the wording rules, or rewrite them in Thai with the PO.
   - The OA's add-friend URL → `NEXT_PUBLIC_LINE_OA_URL` (web).
3. **LINE Login channel**: channel ID → `LINE_LOGIN_CHANNEL_ID` (api). Link it to the OA (bot link feature: *Aggressive*
   or *Normal*) so users add the OA when they log in, otherwise push messages cannot reach them.
4. **LIFF app** inside the LINE Login channel:
   - Endpoint URL: `https://<web-domain>/` (site root), size **Full**, scopes `openid` and `profile`.
   - LIFF ID → `NEXT_PUBLIC_LIFF_ID` (web). `https://liff.line.me/<LIFF_ID>/liff` → `LIFF_URL` (api), and
     `https://liff.line.me/<LIFF_ID>` → `RICHMENU_BASE_URL` (api).
5. **Rich menus** (after the api env is set): from a machine with the repo,
   ```bash
   NOTIFIER=line LINE_CHANNEL_ACCESS_TOKEN=… RICHMENU_BASE_URL=https://liff.line.me/<LIFF_ID> pnpm richmenu:deploy
   ```
   It uploads the lay menu (made default for everyone) and the sangha menu, and prints both ids →
   `RICHMENU_VISITOR_ID`, `RICHMENU_MEMBER_ID`, `RICHMENU_SANGHA_ID`. Visitor is the LINE default; the api links the member menu
   per user when sign-up finishes and the sangha menu when a temple role is granted.
   Rebuild the images first with `pnpm richmenu:build` only if the design changed.
6. Webhook: not used in the MVP (messages are push only). Leave "Use webhook" off.

## 4. Railway (api, Singapore)

1. New project → *Deploy from GitHub repo* → this repository. Region **Southeast Asia (Singapore)**.
2. Settings → Build: **Dockerfile** at `apps/api/Dockerfile`, build context = repository root.
3. Settings → Deploy: health check path **`/health/ready`** (checks the database), restart on failure.
   Start command is in the Dockerfile (`prisma migrate deploy && node dist/main.js`).
4. Add the variables from [the api table](#api-appsapi) below. `PORT` is set by Railway.
5. Custom domain `api.<domain>` → copy the public URL → `API_URL` (web).
6. Run one instance in the MVP: rate limits and the job scheduler are in-process (see SECURITY.md open items).
7. Create the Verifier accounts (once per person), from Railway's shell or a machine with `DATABASE_URL`:
   ```bash
   ADMIN_PASSWORD='<at least 12 characters>' pnpm --filter @matchima/api admin:create -- --email person@org --name "ชื่อ"
   ```
   It prints an `otpauth://` URI: open it as a QR in an authenticator app on the Verifier's phone, then delete it.
   Do **not** run `pnpm db:seed` in production (it creates demo data and dev-only Verifiers).

## 5. Vercel (web)

1. New project → import the repository. **Root directory: `apps/web`**. Framework: Next.js.
   Install command: `pnpm install --frozen-lockfile` (Vercel detects pnpm from the lockfile at the root).
   Build command: `pnpm --filter @matchima/shared build && pnpm build`.
2. Region for functions: **Singapore (sin1)** (close to the api and database).
3. Add the variables from [the web table](#web-appsweb). Domain `<domain>` and `www` redirect.
4. Do not enable Vercel KV / Postgres / Blob: the web app keeps no data of its own (portability rule, CLAUDE.md §6).

## 6. Go-live checklist

- [ ] `https://api.<domain>/health/ready` → `{"status":"ok","db":"ok"}`; `https://<domain>/healthz` → ok
- [ ] Log in through LINE on a phone (LIFF), choose a role, see the right rich menu
- [ ] Verifier login with 2FA at `https://<domain>/admin/login` (desktop)
- [ ] Register a real pilot temple end to end (invite → identity → Verifier approval by 2 people for an abbot)
- [ ] Post a Need, approve it, give a small amount with a real slip, upload proof, close: donors get the LINE messages
- [ ] `GET /v1/admin/notifications?status=DEAD` is empty
- [ ] Slip reader provider chosen and wired (until then every slip in production would be read by the fake reader — **do not launch donations before this**)
- [ ] Legal text for `/terms` and `/privacy` replaced (currently placeholders)

## Environment variables

### api (`apps/api`)

| Variable | Required | Production value | Notes |
|---|---|---|---|
| `NODE_ENV` | yes | `production` | Production refuses fake auth, fake notifier, memory storage |
| `PORT` | no | set by Railway | default 4000 |
| `DATABASE_URL` | yes | Neon pooled URL with `sslmode=require` | |
| `WEB_ORIGIN` | yes | `https://<domain>` | CORS allow-list (comma-separated) and links in LINE messages |
| `JWT_SECRET` | yes | random, ≥ 32 chars | user tokens |
| `ADMIN_JWT_SECRET` | yes | random, ≥ 32 chars, different | Verifier tokens |
| `ACCESS_TOKEN_TTL_SECONDS` | no | `900` | |
| `REFRESH_TOKEN_TTL_DAYS` | no | `30` | |
| `ADMIN_SESSION_TTL_SECONDS` | no | `28800` | 8 hours, no refresh |
| `AUTH_PROVIDER` | yes | `line` | |
| `LINE_LOGIN_CHANNEL_ID` | yes | from LINE Login channel | verifies LIFF ID tokens |
| `NOTIFIER` | yes | `line` | |
| `LINE_CHANNEL_ACCESS_TOKEN` | yes | Messaging API token | **secret** |
| `LIFF_URL` | yes | `https://liff.line.me/<LIFF_ID>/liff` | links in messages |
| `RICHMENU_BASE_URL` | for `richmenu:deploy` | `https://liff.line.me/<LIFF_ID>` | |
| `RICHMENU_VISITOR_ID` | no | printed by `richmenu:deploy` | informational (LINE default) |
| `RICHMENU_MEMBER_ID` | yes | printed by `richmenu:deploy` | linked per user when sign-up finishes |
| `RICHMENU_SANGHA_ID` | yes | printed by `richmenu:deploy` | linked per user at role grant |
| `SLIP_VERIFIER` | yes | `fake` until a provider is chosen | **blocks launch of donations** |
| `STORAGE_DRIVER` | yes | `s3` | |
| `S3_ENDPOINT` | yes | `https://<account>.r2.cloudflarestorage.com` | |
| `S3_REGION` | no | `auto` | |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | yes | R2 token | **secret** |
| `S3_PUBLIC_BUCKET` / `S3_PRIVATE_BUCKET` | no | `matchima-public` / `matchima-private` | |
| `S3_PUBLIC_BASE_URL` | yes | `https://files.<domain>` or r2.dev URL | public bucket only |
| `S3_FORCE_PATH_STYLE` | no | `true` | |
| `SIGNED_URL_TTL_SECONDS` | no | `120` | private files, 30–900 |
| `POLICY_TEMPLE_FUND_ENABLED` | no | `false` | PRD D3 (open) |
| `POLICY_EXPIRED` | no | `USE_FOR_SAME_PURPOSE` | PRD D4 (open, legal review) |
| `POLICY_PLATFORM_FEE_BPS` | no | `0` | must be 0 (C5/D5) |
| `POLICY_PROOF_DUE_DAYS` / `POLICY_PROOF_ESCALATION_DAYS` | no | `30` / `60` | |
| `POLICY_PROOF_REMINDER_DAYS` | no | `23,27,30` | |
| `POLICY_REPORT_AUTO_PAUSE` | no | `false` | |
| `JOBS_ENABLED` | no | `true` on exactly one instance | hourly proof job + minute outbox delivery |
| `API_DOCS_ENABLED` | no | empty (off) | Swagger UI |
| `LOG_LEVEL` | no | `info` | |
| `RATE_LIMIT_DISABLED` | no | never set | tests only |
| `TEST_DATABASE_URL` | CI only | — | integration tests |

Only for the `admin:create` script: `ADMIN_PASSWORD` (set in the shell for one command, never stored).

### web (`apps/web`)

| Variable | Required | Production value | Notes |
|---|---|---|---|
| `API_URL` | yes | `https://api.<domain>` | server-side only |
| `NEXT_PUBLIC_SITE_URL` | yes | `https://<domain>` | canonical URLs, OG images, sitemap |
| `NEXT_PUBLIC_AUTH_MODE` | yes | `line` | `fake` is ignored in production builds |
| `NEXT_PUBLIC_LIFF_ID` | yes | LIFF ID | |
| `NEXT_PUBLIC_LINE_OA_URL` | yes | OA add-friend URL | |

## Rollback

- web: Vercel → Deployments → promote the previous deployment.
- api: Railway → redeploy the previous image. Migrations are additive; never roll a migration back by hand.
  If a migration must be undone, write a new forward migration (append-only data is never rewritten).
