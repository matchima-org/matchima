# Deploy — Matchima MVP

> **Current target (PO, 2026-12-13, DECISIONS MO-9-1): Terra, the box that serves burapha.org**, deployed by the
> burapha umbrella's core v2. See **§T** right below. Sections 1–6 (Neon, R2, LINE, Railway, Vercel) are the earlier
> plan, kept for reference; the LINE section still applies when LINE is set up. The Vercel, Railway and Neon projects
> created on 2026-12-12 are kept, unused.

## T. Terra (burapha core v2)

What lives where:

| Piece | Where |
|---|---|
| Source | this repo (`matchima-org/matchima`), deployed from the tip of `main` only |
| Images | `apps/web/Dockerfile` and `apps/api/Dockerfile`, target `prod`, built from the repo root (`.dockerignore` at the root) |
| Production compose, env key names, nginx vhost, deploy.yml | **this repo, `platform/`** (moved from the umbrella's `infra/projects/matchima/` on 2026-12-18; owner merges). The umbrella keeps core v2 and Terra's shared lists (ports, deploy user, vhost tool) and reads `platform/deploy.yml` from `~/Repositories/Matchima` (`infra/projects/external.yml`) |
| Env values | on the box only: `/srv/matchima/…/web.env`, `api.env` (0600) — never in a repo |
| Ports (127.0.0.1) | web 2260 → container 3000 · api 2261 → container 4000 |
| Public | `https://matchima.org` → Cloudflare → nginx → web. The api is **not** published through nginx in preview; web calls it inside the compose network (`API_URL=http://api:4000`) |
| Health | web `GET /health` (also `/healthz`) · api `GET /health`, `/health/live`, `/health/ready` (DB) — all 200 in every `SITE_MODE` |
| Database | PostgreSQL on Luna, database `matchima` + its own role |
| Migrations | **not** run on start. core v2 `migrate=1` (backup first) runs `npx prisma migrate deploy` in the api image |
| Logs | stdout of both containers |

Commands (from the umbrella, owner present, live window 00:00–07:00 for anything that changes the box):

```sh
cd infra && bundle exec cap production core:deploy project=matchima [services=web,api] [migrate=1]
cd infra && bundle exec cap production core:status project=matchima
cd infra && bundle exec cap production core:rollback project=matchima
```

### SITE_MODE=preview (DECISIONS MO-9-2)

For opening matchima.org before LINE, storage and the slip reader exist:

- **web**: a banner on every page; `noindex, nofollow` (meta + `X-Robots-Tag`), `robots.txt` disallows `/`;
  `/login` `/signup` `/welcome` `/me/*` `/admin/*` `/liff/*` `/dev/*` `/auth/*` `/support` `/giving/report` and every
  `/giving/needs/*/give` show a "not open in this preview" page (HTTP 200, rewritten, URL kept); the header and bottom
  menu have no sign-in; writes through `/bff/*` and `/bff-admin/*` get 403 `PREVIEW_READ_ONLY`; `/support` stays off
  even with `SUPPORT_ENABLED=true`. Reading pages (หอไตร, learning, ถาม AI, search, giving lists) use the sample-content
  fakes, which are allowed in production **only** in preview.
- **api**: every request that is not GET/HEAD/OPTIONS gets 403 `PREVIEW_READ_ONLY` before routing. Env check:
  `AUTH_PROVIDER=disabled`, `STORAGE_DRIVER=none` and the fake notifier are allowed only in preview;
  `JOBS_ENABLED` must be `false`; fake auth and memory storage stay refused in production in every mode; the fake slip
  reader still refuses in production (and preview never reaches it: uploads are writes).
- The web image is built **with** the mode it runs with (`--build-arg SITE_MODE=preview`): static pages read it at
  build time.

Env key **names** for preview (values only on the box):

| web | api |
|---|---|
| `SITE_MODE=preview` (also a build arg) | `NODE_ENV=production` |
| `API_URL` (`http://api:4000`) | `SITE_MODE=preview` |
| `NEXT_PUBLIC_SITE_URL` (build arg, `https://matchima.org`) | `PORT` (4000) |
| `PORT` (3000, set in the image) | `DATABASE_URL` (Luna, role `matchima`) |
| | `WEB_ORIGIN` (`https://matchima.org`) |
| | `JWT_SECRET`, `ADMIN_JWT_SECRET` (random, ≥ 32 chars, **secret**) |
| | `AUTH_PROVIDER=disabled` |
| | `NOTIFIER=fake` |
| | `STORAGE_DRIVER=none` |
| | `JOBS_ENABLED=false` |

Going from preview to live: set the real providers (LINE §3, storage MO-9-3, slip reader P11-4), switch both
`SITE_MODE` to `live`, rebuild the web image, and follow the go-live checklist (§6).
 Everything is configured through environment variables; nothing in the code is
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
3. Do not create the tables yourself: run `npx prisma migrate deploy` in the api image as a separate step (never destructive). Since 2026-12-13 the image no longer migrates on start (core v2 runs migrations with a backup first).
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
   Start command is in the Dockerfile (`node dist/main.js`, target `prod`); run `npx prisma migrate deploy` as a pre-deploy command.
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

**What is still missing, and who has to bring it: [`GO_LIVE.md`](GO_LIVE.md).** It is written from the code by
`node scripts/go-live-check.mjs` (blank texts, hidden parts, stand-ins, env names per switch); a test fails when it is out of date.
Opening the site in stages instead of all at once is assessed, not built, in [`OPENING_STAGES.md`](OPENING_STAGES.md).

Before a start with new values, ask what would stop it. It uses the apps' own checks, shows names only and never a value, opens no
connection and starts nothing: `node scripts/go-live-check.mjs --api <api env file> --web <web env file>`

- [ ] The command above names nothing that stops the start
- [ ] `https://api.<domain>/health/ready` → `{"status":"ok","db":"ok"}`; `https://<domain>/healthz` → ok
- [ ] Log in through LINE on a phone (LIFF), choose a role, see the right rich menu
- [ ] Verifier login with 2FA at `https://<domain>/admin/login` (desktop)
- [ ] Register a real pilot temple end to end (invite → identity → Verifier approval by 2 people for an abbot)
- [ ] Post a Need, approve it, give a small amount with a real slip, upload proof, close: donors get the LINE messages
- [ ] `GET /v1/admin/notifications?status=DEAD` is empty
- [ ] Slip reader provider chosen and wired (until then every slip in production would be read by the fake reader — **do not launch donations before this**)
- [ ] Legal text for `/terms` and `/privacy` replaced (currently placeholders)

## 7. Opening ลานสนทนา (only when the owner orders it)

Built and switched off (`docs/PRD.md` §15, assumptions MO-11). In this order:

1. The lawyer's six texts replace the blanks in `BOARD_TEXTS` (`packages/shared/src/board.ts`), and
   `BOARD_CONSENT_VERSION` goes up. Until then both apps refuse to start in production with the board on.
2. The owner chooses the file store (MO-9-3) and sets the `BOARD_*` limits below. A limit left empty hides that part.
   **Proposed by the PO on 2026-12-25, to be confirmed by the owner when it opens** (in no code and no default): 3 pictures of 5 MB
   each · sound of 5 minutes and 8 MB · 48 hours before the reading room · video links from `youtube.com` and `youtu.be`.
   Sound files are cleaned of their tags inside the api: no program was added, so the api image did not grow (MO-14-4).
3. Deploy with migrations: `20261224100000_board_enum_values`, `20261224100100_board`. They only add.
4. One admin account per moderator:
   `ADMIN_PASSWORD='<at least 12 characters>' pnpm --filter @matchima/api admin:create -- --email person@org --name "ชื่อ" --role BOARD_MODERATOR`
   (run it again with the other role for a person who is also a giving Verifier).
5. `BOARD_ENABLED=true` for **both** api and web, then restart both. Pages read it on each request; no rebuild.
6. Check: `/pativedha/board` answers 200, a plain-text thread shows at once, a thread with a picture waits in `/admin/board`.

To close it again: `BOARD_ENABLED=false` for both and restart. Every board address answers 404 and nothing links to it;
the threads stay in the database.

## 8. Opening ห้องสนทนาสด (only when the owner orders it)

Built and switched off (`docs/PRD.md` §16, assumptions MO-13). **Nothing in this section has been done**: it is the list of what has to
exist first, for the owner to order. The ports and settings are from LiveKit's docs, read on 2026-12-24:
[ports and firewall](https://docs.livekit.io/home/self-hosting/ports-firewall/) ·
[deployment](https://docs.livekit.io/home/self-hosting/deployment/) ·
[benchmarks](https://docs.livekit.io/home/self-hosting/benchmark/).

### What the owner decides

| # | What | Notes |
|---|---|---|
| 1 | Where the LiveKit server stands | A small machine of its own is the safer choice. Live sound cannot pass through Cloudflare, so the real address of that machine is public. On Terra this would also give away the address that Cloudflare hides today for every site on it. LiveKit Cloud needs an account and sends members' voices through another company: the order rules it out, and the lawyer would have to look at it first |
| 2 | A name for it | For example `live.<domain>`, DNS only (not proxied), with a certificate that browsers trust; "self-signed certs do not work here" |
| 3 | `LIVE_HOST_GRACE_SECONDS` | How long a room may stay open without a host. 5 to 3,600 seconds. When a host's connection simply breaks, about 20 seconds more pass before the sound server notices (36 seconds in all with 15 set, measured on 24 Dec). **Proposed by the PO on 2026-12-25, to be confirmed by the owner: 60** |
| 4 | `LIVE_ROOM_MAX_LISTENERS` | The most listeners a room may be given, and what the form starts with; hosts and invited speakers come on top (MO-13-19). **Proposed by the PO on 2026-12-25, to be confirmed by the owner: 100.** Change it only while no room is open: the sound server keeps the number a room was made with. No load test done. LiveKit reports 10 speakers and 3,000 listeners on a machine with 16 cores; a small one carries far less |
| 5 | Who hosts first | Appointed in `/admin/live` (step 6) |

### Ports of the LiveKit server

| Port | Open to the internet | For |
|---|---|---|
| 443 TCP | yes | `wss://`: a proxy with the certificate, which passes on to 7880 |
| 7880 TCP | no | the server's own port, behind that proxy. The api uses the same public address |
| 7881 TCP | yes | sound for people whose network blocks UDP |
| 50000–60000 UDP, or 7882 UDP alone | yes | sound. One port is enough with `rtc.udp_port` |
| 3478 UDP and 5349 TCP (443 without a load balancer) | only with TURN | offices and networks that let nothing else through. TURN needs its own name and certificate |

Nothing else: no Egress, no Ingress, no Agents. Without Egress a recording is not possible at all, and that is how it has to stay
(owner decision 4).

### Settings of the LiveKit server

`scripts/livekit-local.yaml` is for this computer only. The real one needs: `room.auto_create: false` (**must**: otherwise a closed room
comes back when someone enters it), `rtc.use_external_ip: true`, a key pair made for it (secret of 32 characters or more, never the
one in this repo), `livekit/livekit-server` v1.14.1 or later of v1, host networking in Docker, a larger UDP receive buffer (the server
itself asks for 5,000,000 bytes when it starts). Redis only when there is more than one server.

### In this order

1. The lawyer's three texts replace the blanks in `LIVE_TEXTS` (`packages/shared/src/live.ts`) and `LIVE_CONSENT_VERSION` goes up;
   the foundation's name replaces `[ชื่อมูลนิธิ]` in `apps/web/src/i18n/th-live.ts`. Until the texts are there both apps refuse to start in
   production with the rooms on.
2. The LiveKit server, its name, certificate and ports, as above.
3. The new key names go into `platform/env.schema`, the values into the two env files on the box: `LIVE_ENABLED` and `LIVEKIT_URL` in
   both; `LIVE_AUDIO_PROVIDER=livekit`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LIVE_HOST_GRACE_SECONDS`, `LIVE_ROOM_MAX_LISTENERS` in the api's only. The key and
   the secret never go to the web app.
4. Deploy with migrations: `20261224200000_live_enum_values`, `20261224200100_live`, `20261225100000_live_cancel_reason`,
   `20261225110000_live_room_max_listeners`. They only add. `JOBS_ENABLED=true` on exactly one
   api: it is what closes rooms and sends people out.
5. An admin account with the role `BOARD_MODERATOR` for everyone who schedules rooms (§7 step 4).
6. `LIVE_ENABLED=true` for **both** and restart both. In `/admin/live` appoint the hosts and schedule a room for the test.
7. The list in [`LIVE_MANUAL_TEST.md`](LIVE_MANUAL_TEST.md) on real phones, before anyone is told about the rooms.

To close it again: a host closes the open rooms (or the LiveKit server is stopped), then `LIVE_ENABLED=false` for both and restart. In
that order: with the switch off the api no longer looks after a room that is still open. Every address answers 404 and nothing links to
it; the schedule stays in the database.

Restarting or upgrading the LiveKit server: only when no room is open (`/admin/live` shows none as กำลังสด). While the server does not
answer, the api cannot see whether a host is in a room, so after `LIVE_HOST_GRACE_SECONDS` it ends every open room, and an ended room
does not open again: the team has to schedule a new one (MO-13-3). Restarting the api is harmless for open rooms: when it starts it
looks at once for rooms that ended while it was away and ends their sound.

## Environment variables

### api (`apps/api`)

| Variable | Required | Production value | Notes |
|---|---|---|---|
| `NODE_ENV` | yes | `production` | Production refuses fake auth, fake notifier (unless preview), memory storage |
| `SITE_MODE` | no | `live` (`preview` for the read-only preview, §T) | `preview` refuses every write with 403 |
| `PORT` | no | set by Railway | default 4000 |
| `DATABASE_URL` | yes | Neon pooled URL with `sslmode=require` | |
| `WEB_ORIGIN` | yes | `https://<domain>` | CORS allow-list (comma-separated) and links in LINE messages |
| `JWT_SECRET` | yes | random, ≥ 32 chars | user tokens |
| `ADMIN_JWT_SECRET` | yes | random, ≥ 32 chars, different | Verifier tokens |
| `ACCESS_TOKEN_TTL_SECONDS` | no | `900` | |
| `REFRESH_TOKEN_TTL_DAYS` | no | `30` | |
| `ADMIN_SESSION_TTL_SECONDS` | no | `28800` | 8 hours, no refresh |
| `AUTH_PROVIDER` | yes | `line` | `disabled` only in preview |
| `LINE_LOGIN_CHANNEL_ID` | yes | from LINE Login channel | verifies LIFF ID tokens |
| `NOTIFIER` | yes | `line` | |
| `LINE_CHANNEL_ACCESS_TOKEN` | yes | Messaging API token | **secret** |
| `LIFF_URL` | yes | `https://liff.line.me/<LIFF_ID>/liff` | links in messages |
| `RICHMENU_BASE_URL` | for `richmenu:deploy` | `https://liff.line.me/<LIFF_ID>` | |
| `RICHMENU_VISITOR_ID` | no | printed by `richmenu:deploy` | informational (LINE default) |
| `RICHMENU_MEMBER_ID` | yes | printed by `richmenu:deploy` | linked per user when sign-up finishes |
| `RICHMENU_SANGHA_ID` | yes | printed by `richmenu:deploy` | linked per user at role grant |
| `SLIP_VERIFIER` | yes | `fake` until a provider is chosen | **blocks launch of donations** |
| `STORAGE_DRIVER` | yes | `s3` | `none` only in preview |
| `S3_ENDPOINT` | yes | `https://<account>.r2.cloudflarestorage.com` | |
| `S3_REGION` | no | `auto` | |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | yes | R2 token | **secret** |
| `S3_PUBLIC_BUCKET` / `S3_PRIVATE_BUCKET` | no | `matchima-public` / `matchima-private` | |
| `S3_PUBLIC_BASE_URL` | yes | `https://files.<domain>` or r2.dev URL | public bucket only. Its host must also stand in `images.remotePatterns` (`apps/web/next.config.ts`, read when the web image is built): without it every page that shows a stored picture answers 500 |
| `S3_FORCE_PATH_STYLE` | no | `true` | |
| `SIGNED_URL_TTL_SECONDS` | no | `120` | private files, 30–900 |
| `BOARD_ENABLED` | no | empty (off) | ลานสนทนา (PRD §15). Only `true` opens it; always off in preview. The api does not start with it on while a lawyer text is blank. Same value as in the web app |
| `BOARD_IMAGE_MAX_COUNT` / `BOARD_IMAGE_MAX_MB` | no | **owner sets** | both needed, else no pictures. 1–20 / 1–10 |
| `BOARD_AUDIO_MAX_MINUTES` / `BOARD_AUDIO_MAX_MB` | no | **owner sets** | both needed, else no sound. 1–180 / 1–10 |
| `BOARD_VIDEO_HOSTS` | no | **owner sets** | comma list of domains; empty = no video links |
| `BOARD_READER_DELAY_HOURS` | no | **owner sets** | empty = only approved threads reach the reading room. 0–8760 |
| `LIVE_ENABLED` | no | empty (off) | ห้องสนทนาสด (PRD §16). Only `true` opens it; always off in preview. The api does not start with it on while a lawyer text is blank or a value below is missing. Same value as in the web app |
| `LIVE_AUDIO_PROVIDER` | with `LIVE_ENABLED` | `livekit` | `fake` is for tests and refused in production |
| `LIVEKIT_URL` | with `LIVE_ENABLED` | `wss://live.<domain>` | nothing after the host. Same value as in the web app |
| `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | with `LIVE_ENABLED` | made for this server, secret ≥ 32 characters | **secret**, api only |
| `LIVE_HOST_GRACE_SECONDS` | with `LIVE_ENABLED` | **owner sets** | 5–3600. A room without a host closes after this many seconds |
| `LIVE_ROOM_MAX_LISTENERS` | with `LIVE_ENABLED` | **owner sets** | 1 or more. The most listeners a room may be given; the team can set a lower number for each room |
| `POLICY_TEMPLE_FUND_ENABLED` | no | `false` | PRD D3 (open) |
| `POLICY_EXPIRED` | no | `USE_FOR_SAME_PURPOSE` | PRD D4 (open, legal review) |
| `POLICY_PLATFORM_FEE_BPS` | no | `0` | must be 0 (C5/D5) |
| `POLICY_PROOF_DUE_DAYS` / `POLICY_PROOF_ESCALATION_DAYS` | no | `30` / `60` | |
| `POLICY_PROOF_REMINDER_DAYS` | no | `23,27,30` | |
| `POLICY_REPORT_AUTO_PAUSE` | no | `false` | |
| `JOBS_ENABLED` | no | `true` on exactly one instance | hourly proof job + minute outbox delivery + the check of open rooms every 2 seconds (`LIVE_ENABLED`); must be `false` in preview |
| `API_DOCS_ENABLED` | no | empty (off) | Swagger UI |
| `LOG_LEVEL` | no | `info` | |
| `RATE_LIMIT_DISABLED` | no | never set | tests only |
| `TEST_DATABASE_URL` | CI only | — | integration tests |

Only for the `admin:create` script: `ADMIN_PASSWORD` (set in the shell for one command, never stored).

### web (`apps/web`)

| Variable | Required | Production value | Notes |
|---|---|---|---|
| `SITE_MODE` | no | `live` (`preview`, §T) | also a Docker build arg |
| `BOARD_ENABLED` | no | empty (off) | ลานสนทนา, read when a page is asked for (no rebuild). Same value as in the api; the web app does not start with it on while a lawyer text is blank |
| `LIVE_ENABLED` | no | empty (off) | ห้องสนทนาสด, read when a page is asked for (no rebuild). Same value as in the api; the web app does not start with it on while a lawyer text is blank or `LIVEKIT_URL` is not `wss://` |
| `LIVEKIT_URL` | with `LIVE_ENABLED` | `wss://live.<domain>` | the only address besides our own that a page may connect to (CSP). Never a key here |
| `SUPPORT_ENABLED` | no | empty (off) | `/support`. Only `true` opens it, and there is nothing yet that takes its slips in production (MO-8-3) |
| `API_URL` | yes | `https://api.<domain>` (Terra: `http://api:4000`) | server-side only |
| `NEXT_PUBLIC_SITE_URL` | yes | `https://<domain>` | canonical URLs, OG images, sitemap |
| `NEXT_PUBLIC_AUTH_MODE` | yes | `line` | `fake` is ignored in production builds |
| `NEXT_PUBLIC_LIFF_ID` | yes | LIFF ID | |
| `NEXT_PUBLIC_LINE_OA_URL` | yes | OA add-friend URL | |

## Rollback

- web: Vercel → Deployments → promote the previous deployment.
- api: Railway → redeploy the previous image. Migrations are additive; never roll a migration back by hand.
  If a migration must be undone, write a new forward migration (append-only data is never rewritten).
