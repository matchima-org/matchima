# BUILD_MVP — Build the whole Sahadhammika MVP (autonomous run)

You are the developer. Build the complete MVP described in this repo, end to end, without waiting for PO approval between steps. This file replaces the step-by-step stops in `docs/KICKOFF.md`; its Sprint 0 steps are now Phase 0–2 below.

## 0. Read first (in this order)
1. `CLAUDE.md` — rules, constraints C1–C7, glossary. **It wins over everything else.**
2. `docs/PRD.md` — especially sections 2, 4, 5, 11, 13
3. `docs/design/README.md` — screen → route map, responsive rules, wording rules
4. `docs/design-system/` — `tokens.json`, `README.md`, `components/*/README.md`
5. Open the screens in `docs/design/screens/` in a browser (Playwright) and look at them before building each UI phase

## 1. Operating mode
- **Do not stop for approval.** Work phase by phase until Phase 11 is done.
- When something is unclear and not a hard stop: pick the option that is **safest for donors and monks and easiest to change later**, write it in `docs/DECISIONS_PENDING.md` (question · what you chose · why · how to change it), and continue.
- Open PO decisions D3, D4, D5 → implement as config/feature flags with the PRD's proposed default. Do not hard-code.
- Everything external sits behind an interface with a **fake/local implementation**, so the whole system runs locally with no real accounts:
  - LINE Login / LIFF → `AuthProvider` with a dev login page to pick a seeded user and role (dev only, disabled when `NODE_ENV=production`)
  - LINE Messaging → `Notifier` (fake writes to console + `notification_outbox` table)
  - Slip check → `SlipVerifier` (fake: amount/ref from filename or manual) + manual review queue in admin
  - Storage → S3 API; local uses MinIO in `docker-compose.yml` (public + private bucket)
  - Email for admin 2FA → TOTP (no email provider needed)
- Never put real secrets in the repo. `.env.example` only.

### Hard stops — stop, write `docs/BLOCKED.md`, and end the run
- A requirement would force breaking C1–C7 (for example a monk's personal bank account, the platform holding money, health data on a public page, a "tax-deductible" label on a receiver not enrolled in e-Donation)
- Changing the money flow (who receives, who can change a receiving account)
- Deleting or rewriting data in append-only tables
- Anything needing a paid account, real credentials, or a production deploy

## 2. Git
- Work on branch `build/mvp` from `main`. One commit (or more) per phase, message `phase N: <summary>`.
- Run lint, typecheck and tests before every commit. Do not commit red.
- **Do not push, do not merge into `main`.** The PO reviews and pushes.

## 3. Phases and Definition of Done

### Phase 0 — Monorepo
pnpm + Turborepo: `apps/web` (Next.js App Router, TS strict, Tailwind, shadcn/ui), `apps/api` (NestJS + Fastify), `packages/shared` (Zod schemas, enums, types). ESLint, Prettier, Vitest (web/shared) + Jest (api), GitHub Actions CI (lint · typecheck · test · build). `docker-compose.yml` with Postgres 16 + MinIO. `apps/api/Dockerfile`. `.env.example` for both apps.
Tailwind theme generated from `docs/design-system/tokens.json` (script, not hand-copied). Fonts Noto Serif Thai 600 + IBM Plex Sans Thai Looped 400/600 via `next/font`. Favicons from `assets/brand/`.
**DoD:** `pnpm i && docker compose up -d && pnpm dev` starts web on :3000 and api on :4000; CI workflow passes locally (`pnpm turbo lint typecheck test build`).

### Phase 1 — Data model
Prisma schema: `User`, `RoleAssignment`, `Temple`, `TempleMember`, `InviteCode`, `Receiver` (type TEMPLE|FOUNDATION, account name, bank, PromptPay/QR payload, eDonationEnrolled, verifiedAt), `ReceiverChangeRequest` (two approvals), `IdentityVerification`, `Need`, `NeedEndorsement`, `VerificationDecision`, `Donation`, `Slip`, `Proof`, `Document` (bucket PUBLIC|PRIVATE, sensitivity), `AuditLog`, `NotificationOutbox`, `Report` (suspicious-item reports).
- Money: `amountSatang Int` everywhere. No floats.
- Receiver may only belong to a Temple or a partner Foundation. No field for a person's account (C2).
- Health-related documents always `PRIVATE` (C6).
- Raw SQL migration: triggers that block UPDATE/DELETE on `Donation`, `Proof`, `AuditLog`, `VerificationDecision`. Corrections = new rows.
- Seed script with clearly fake data (names prefixed `[ตัวอย่าง]`): 3 temples (1 e-Donation, 1 via foundation, 1 suspended), 1 foundation, users for every role, Needs in every state.
**DoD:** `pnpm db:reset` migrates + seeds; a test proves UPDATE on `Donation` fails; `docs/ERD.md` (Mermaid) generated.

### Phase 2 — Domain rules (api, pure services + tests)
- Need state machine exactly as PRD §4 + CLAUDE.md: DRAFT → ENDORSED → VERIFIED(OPEN) → FUNDED → FULFILLED → CLOSED; REJECTED, CHANGES_REQUESTED, EXPIRED. Unit test every allowed and forbidden transition. Every transition writes `AuditLog` in the same DB transaction.
- Who may do what: creator (Monk or Steward) ≠ endorser (Abbot) ≠ verifier (Verifier). Nobody approves their own item.
- Auto-FUNDED when confirmed donations ≥ target; donations after that are refused with a friendly message.
- Proof deadline: 30 days after FUNDED → temple blocked from creating new Needs; 60 days → escalation flag. Implement as a scheduled job (Nest `@nestjs/schedule`) + idempotent tests with a fake clock.
- Two-person rule: receiving-account change and Abbot identity approval need 2 different Verifiers.
- EXPIRED handling follows D4 config flag.
**DoD:** coverage ≥ 90% on domain services; all rule tests green.

### Phase 3 — Auth & roles
LIFF ID token verify → api issues JWT (short access + refresh). Dev login in fake mode. Role guards for Donor, Monk, Steward, Abbot, Verifier. Monk/Steward role requires invite code or temple approval + IdentityVerification (ใบสุทธิ + selfie → abbot endorse → admin 6-item checklist). Admin: email + password + TOTP 2FA, separate session.
**DoD:** guard tests for every role × endpoint group; a user without verification cannot reach sangha endpoints.

### Phase 4 — API
REST under `/v1`, Zod DTOs from `packages/shared`, OpenAPI at `/docs`. Endpoints for: public needs list/search/filter/sort, need detail, temple page, transparency stats; donation create (returns receiver QR payload) + slip upload; my giving; monk/steward need create/edit/submit; abbot endorse; proof upload; temple members/invite codes; admin queues (needs, identity, slips, overdue), decisions, suspend temple, receiver change (2 approvals), audit log read; report suspicious item. Rate limit public + upload endpoints. Signed URLs for private files, short expiry.
**DoD:** e2e API tests (supertest) for the main donor and temple flows.

### Phase 5 — Donor web (responsive)
Routes and screens per `docs/design/README.md`: `/`, `/needs`, `/needs/[id]`, `/needs/[id]/give`, `/temples/[id]`, `/about`, `/me/giving`. One route per page, mobile-first, desktop `UI-Web-*` and mobile `UI-M-*` must both match. Shared components first (Button, Badge, ProgressBar, NeedCard, Input, header, footer with the disclaimer, mobile tab bar). Wording rules in the design README are mandatory. SEO metadata + OG image per Need.
**DoD:** Playwright screenshots at 390px and 1440px for every route saved to `docs/screenshots/`; no horizontal scroll at 360px; axe a11y check has no serious violations.

### Phase 6 — LIFF: lay + sangha
`/liff/*`, mobile layout only (max 480px centred). Screens: L0 role, L1 merit, M0 verify, MonkRequest, M2 my requests, T0 onboard, T1 temple home, T2 new need, T3 endorse, T4 proof, T5 temple & members. Monk screens never say "ขอเงิน".
Rich menus: script `pnpm richmenu:build` that renders the two menus (`UI-RM-Lay`, `UI-RM-Sangha`) to 2500×1686 PNG and a script `pnpm richmenu:deploy` that would upload them via the Messaging API and link per user on role change (runs only when real credentials exist; fake mode logs).
**DoD:** Playwright e2e: monk verifies → creates Need → abbot endorses → appears in admin queue.

### Phase 7 — Admin
`/admin/*` per UI-A1…A5, desktop only (≥ 1024px; smaller shows "กรุณาใช้คอมพิวเตอร์สำหรับงานตรวจสอบ"). Queue with 6-item checklist, identity review with 2-person approval, slip review, overdue temples (30/60 days), audit log (read-only, filter, CSV export). Health documents visible only here, every view logged in AuditLog.
**DoD:** e2e: verifier approves Need → public page shows it; second verifier required for receiver change.

### Phase 8 — Notifications
LINE messages through `Notifier` + outbox (retry, idempotent): need approved/rejected, endorsement request to abbot, donation confirmed, need funded, proof due (7 days / overdue), proof published → report to every donor of that Need. Message copy in Thai, follows wording rules.
**DoD:** outbox tests; fake notifier shows all messages for one full Need lifecycle.

### Phase 9 — Slips & money confirmation
Donation flow: donor sees receiver QR (temple or foundation only) → pays in own bank app → uploads slip → `SlipVerifier` → CONFIRMED / NEEDS_REVIEW / REJECTED. Duplicate-slip detection (hash + ref). Platform never receives money (C5). Tax badge only when the receiver is enrolled in e-Donation (C7).
**DoD:** tests for duplicate slip, over-target, wrong receiver, review queue.

### Phase 10 — Hardening
Security headers, CSRF where cookies are used, input size limits, file-type sniffing for uploads, EXIF strip on public images, PII minimisation in logs, PDPA: privacy page placeholder + data export/delete request endpoint (delete = anonymise; append-only rows kept). Error pages in Thai. Health check endpoints. Basic metrics for PRD §7 KPIs (SQL views or an admin stats page).
**DoD:** `pnpm audit` has no high/critical; OWASP checklist in `docs/SECURITY.md`.

### Phase 11 — Handover
- `README.md`: run locally, env vars, scripts, architecture diagram
- `docs/DEPLOY.md`: Vercel (web) + Railway Singapore (api) + Neon + R2 + LINE channel setup, step by step, with every env var
- `docs/STATUS.md`: what is done per phase, test counts, screenshots index, known gaps, what needs real credentials
- `docs/DECISIONS_PENDING.md`: every assumption you made, for PO review
**DoD:** fresh clone → README steps → app runs with seed data.

## 4. Quality bar (every phase)
- TypeScript strict, no `any` without a comment why
- Zod validation at every API boundary; shared schemas, no duplication
- Money only in satang integers; format with Thai locale in UI only
- Every state change → AuditLog in the same transaction
- Thai UI copy matches the design screens; do not invent new marketing claims
- If a design screen and the PRD disagree → follow PRD/CLAUDE.md and log it in DECISIONS_PENDING

## 5. Final message when done
Reply with: phases completed, test summary, path to `docs/STATUS.md`, top 5 items from `DECISIONS_PENDING.md`, and anything in `BLOCKED.md`.
