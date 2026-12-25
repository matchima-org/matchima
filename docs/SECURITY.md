# Security — Matchima MVP

Status of the MVP against the OWASP Top 10 (2021), plus the platform's own non-negotiable rules (CLAUDE.md §2).
Each line names where the control lives and which test proves it. "Open" items are listed at the end and in
`docs/DECISIONS_PENDING.md`.

Report a vulnerability privately to the platform team (contact on `/contact`); do not open a public issue.

## Platform rules that are security controls

| Rule | Control | Proof |
|---|---|---|
| C5 the platform never holds money | No payment, wallet or payout module exists. Donors pay the receiver's own account (QR = receiver account). `platformHeldSatang` is a constant 0 | `test/flows.e2e-spec.ts`, `test/slips.e2e-spec.ts` |
| C2 receiver is an institution | Account-name rule + Verifier checklist; a slip paid to another account can only be rejected | `schemas.test.ts` (shared), `slips.e2e-spec.ts` "wrong receiver" |
| C6 health data private | `MEDICAL_DOC` / identity files go to the private bucket; signed URLs (≤ 15 min, default 2 min) only for Verifiers; every view writes `document.view` to the AuditLog; never in public DTOs or logs | `flows.e2e-spec.ts`, `web/e2e/admin-screens.spec.ts` (C6 test) |
| AO append-only | DB triggers + `REVOKE UPDATE, DELETE, TRUNCATE` on Donation, Proof, AuditLog, VerificationDecision; corrections are new rows | `test/append-only.int-spec.ts` |
| SM / 2P | Need status only via `NeedLifecycleService`; receiver change and abbot identity need two different Verifiers | `need-state-machine.spec.ts`, `web/e2e/admin.spec.ts` (2P) |

## OWASP Top 10

### A01 Broken access control
- Every api route is guarded: `@Authed()` (LINE user), `@Sangha(...positions)` (verified temple role), `@Admin()` (Verifier). Role is re-read from the DB on each request; an anonymised user is rejected at once (`ActorService.forUser`).
- Temple-scoped checks in `domain/permissions.ts` (abbot of *this* temple, steward of *this* temple, creator of *this* Need). Unit-tested.
- Verifier session is server-side (revocable), separate JWT secret and audience; separate web cookie `sd_adm` (SameSite=Strict) and proxy `/bff-admin` that only forwards `admin/*`.
- Role × endpoint matrix: `test/auth.e2e-spec.ts`.
- ลานสนทนา (off by default): `BoardSwitchGuard` stands before every other guard, so with the switch off each board route is 404 for everyone. Reading is public, every write needs a signed-in member, and the queue needs the role `BOARD_MODERATOR`, which gives nothing on the giving side (and `VERIFIER` gives nothing here). Public answers hold no user id, no role, no number of อนุโมทนา and never say who reported. `test/board.e2e-spec.ts`.
- ห้องสนทนาสด (off by default): `LiveSwitchGuard` works the same way. Nobody may send sound with the pass they come in with: the api gives that right at the sound server, person by person, and compares every open room with its own record every 2 seconds. A LiveKit server of one's own does not cancel old passes, so someone who was sent out can come back for up to about 2 seconds with a program of their own; our page never plays anyone the api does not have on the stage (MO-13-1). Role, seat and room are checked again for every action of a host, with the room locked. Public answers hold no user id, and nobody is told who reported. `test/live.e2e-spec.ts`, and with real sound `web/e2e-live/room.spec.ts`.

### A02 Cryptographic failures
- TLS terminates at Vercel / Railway; HSTS (2 years, preload) on web and api.
- Refresh tokens stored only as SHA-256 hashes, rotated on every use (reuse → session revoked). Verifier passwords bcrypt; TOTP 2FA mandatory.
- Secrets only in env vars; `.env` files are git-ignored, only `.env.example` is committed. Production refuses to start with fake auth, fake notifier or memory storage (`config/env.ts`).

### A03 Injection
- All input validated with shared Zod schemas at the api boundary (`ZodPipe`); unknown fields stripped.
- Prisma queries; the few raw SQL queries use tagged templates (parameterised) — `kpi.service.ts`, row locks.
- React escapes output; no `dangerouslySetInnerHTML` with user data. LINE messages are plain text.

### A04 Insecure design
- Money never touches the platform (C5). Donations are recorded only from a confirmed slip, inside a row lock on the Need (no double-filling: `slips.e2e-spec.ts` concurrency test).
- Notifications use a transactional outbox: a message exists only if the change committed.

### A05 Security misconfiguration
- api: `@fastify/helmet` (CSP, nosniff, frameguard, HSTS), CORS limited to `WEB_ORIGIN`, body limit 1 MB, multipart 10 MB / 1 file / 10 fields. Swagger `/docs` off in production unless `API_DOCS_ENABLED=true`.
- api CSP: `script-src 'self'`, no inline script anywhere, Swagger's page included.
- web CSP, two groups (PO 2026-12-25, MO-14-7; `src/lib/csp.ts`, `src/lib/inline-scripts.ts`, `src/middleware.ts`):
  - **Pages for signed-in people, pages that show what members wrote, and every address not named below:** `script-src` has a nonce made for each request and no `'unsafe-inline'`.
  - **Reading and information pages** (`/`, `/about`, `/changelog`, `/contact`, `/knowledge`, `/library`, `/methodology`, `/pariyatti`, `/patipatti`, `/search`, `/terms`, and `/pativedha` while ลานสนทนา and ห้องสนทนาสด are off) keep `'unsafe-inline'`. A nonce has to be new for every request, so a page that carries one can never be served from a cache; these are the pages that could be. With the board on, the reading room moves to the strict group, because it lists members' threads.
  - Known limits: no page is cached today (the header reads who is signed in), and a browser keeps the policy of the page it loaded first, so someone who comes in on a reading page and clicks on stays under the looser one until the next full load.
- web, other headers: `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`, `X-Frame-Options: DENY`, nosniff, Referrer-Policy, Permissions-Policy, no `x-powered-by`. Admin pages `noindex`.
- Tests: `test/hardening.e2e-spec.ts`, `web/e2e/hardening.spec.ts`.

### A06 Vulnerable and outdated components
- `pnpm audit`: **0 critical, 0 high** (2 moderate in `@nestjs/cli` build tooling: `glob`/`minimatch`, not shipped at runtime).
- Transitive pins with reasons in `pnpm-workspace.yaml` (`overrides`). Exact versions in every `package.json`; only listed packages may run install scripts (`allowBuilds`).
- CI runs `pnpm audit --audit-level high` on every push (`.github/workflows/ci.yml`); it was failing before Phase 10 and passes now.

### A07 Identification and authentication failures
- Donors/sangha: LINE Login (LIFF ID token verified by the api) → own JWT (15 min) + refresh (30 days, httpOnly, rotated). Web keeps tokens only in httpOnly cookies.
- Verifiers: email + bcrypt + TOTP, 5 attempts/min per IP, 8-hour session, no refresh.
- Choosing "พระสงฆ์ / ผู้ดูแลวัด" grants nothing: an invite or temple approval + identity verification is required.

### A08 Software and data integrity failures
- CSRF: double-submit cookie (`sd_csrf` + `x-sd-csrf` header) and Origin check on every non-GET through `/bff` and `/bff-admin`; admin cookie SameSite=Strict.
- Uploads: real type sniffed from magic bytes (declared type/name ignored); images re-encoded with sharp (EXIF/GPS stripped, orientation applied, max 2400 px, 40 MP input cap). `sanitize.spec.ts`. Sound files lose title, artist, place, device, dates and pictures before they are kept, without being decoded; one that cannot be cleaned is refused, and each file is read in a single pass so that one built for it cannot stop the api. `audio-clean.spec.ts`.
- Duplicate slips: SHA-256 of the image (refused) and bank reference (review).
- ลานสนทนา files: private bucket only (also a database rule), streamed by the api after a status check on every request, never through a signed URL in a page. Sound is recognised by its bytes (WebM, Ogg, M4A, MP3, WAV) and served with its own type and `nosniff`. The microphone is allowed only for our own pages and only while the board is on (`Permissions-Policy`).
- ห้องสนทนาสด: no sound is stored anywhere, and no code starts a recording, an export or a transcript (`no-recording` tests in both apps). While `LIVE_ENABLED` is on the browser may connect to the one address in `LIVEKIT_URL` (CSP) and our own pages may use the microphone. The key of the sound server stays in the api; a browser gets a pass of 60 seconds for one room.

### A09 Security logging and monitoring failures
- AuditLog row for every state change and every Verifier action, written in the same transaction; read-only console with CSV export.
- Request logs: method, path (no query string), status, time. Authorization, cookies and bodies are redacted (`main.ts`). The notification outbox and its ops view never show message text.
- Failed LINE deliveries are visible at `GET /v1/admin/notifications?status=DEAD`.
- Health: api `/health/live`, `/health/ready` (DB); web `/healthz`.

### A10 Server-side request forgery
- The api only calls fixed hosts: LINE (`api.line.me`, `api-data.line.me`), the configured S3/R2 endpoint and, while ห้องสนทนาสด is on, the configured LiveKit server. No user-supplied URL is ever fetched.
- A video in ลานสนทนา is a link to a domain on the owner's list (https only). Nobody fetches or embeds it.

## Privacy (PDPA)
- `/privacy` (placeholder text pending legal review): signed-in users can download their data (`GET /v1/me/data-export`, JSON, audited) and delete their account (`POST /v1/me/delete`, typed confirmation).
- Delete = anonymise: name replaced, LINE id removed, sessions/roles/memberships revoked, follows removed, queued messages dropped. Donations, slips, proofs and audit rows stay (append-only) and now point to an anonymous user.
- Verifier accounts cannot self-delete through this endpoint.

## Open items (need a decision or a later phase)
1. The reading pages still allow `'unsafe-inline'` in `script-src` (A05, by PO order). Giving them a nonce as well costs nothing while no page is cached, and closes the gap named there: the PO decides (MO-14-7). `style-src` allows it everywhere.
2. Retention period and deletion of identity / medical documents after anonymisation (legal advice needed).
3. Rate limiting is per api instance (in memory). With more than one instance, use a shared store.
4. Slip-reader provider not chosen; when chosen, review what slip data leaves our systems.
5. Add dependency update automation (Renovate/Dependabot) so pins in `pnpm-workspace.yaml` get removed when parents are fixed.
6. Malware scanning of uploaded PDFs is not done (images are re-encoded; PDFs are stored as-is in the private bucket and only opened by Verifiers).
7. ลานสนทนา: files of deleted posts stay in the private bucket until the lawyer gives a period (MO-11-24).
