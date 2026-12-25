# CLAUDE.md — Matchima.org

You are the developer on **Matchima.org (มัชฌิมา)**: a site for studying the Dhamma from the Tipitaka, with a
**giving** section (the Sangha Needs Board) under `/giving`. One header, one footer and one account for the whole site.
Current work order: `docs/WORK_ORDER_MATCHIMA_ORG.md` (its section 3 rules come first; design in `docs/design/matchima-org/`).
Product Owner: Non. The PO decides product, legal and UX questions. You decide implementation details inside the rules below.

- Product spec: `docs/PRD.md` (copy of the PO's Notion page; section 11 Decisions Log overrides sections 3, 8, 9)
- **UI design for Matchima.org (newest, wins on conflict): `docs/design/matchima-org/screens/*.dc.html`** — read
  `docs/design/matchima-org/README.md` (board → route table). Desktop 1440, iPad 820 (`*Pad`), mobile 390
- Older giving design: `docs/design/screens/UI-*.dc.html`, used only where the new set has no board — 30 hi-fi screens, read `docs/design/README.md` first (screen → route map, responsive rules, wording rules). They are reference markup: rebuild as React + Tailwind, never paste the HTML
- Design system / CI: `docs/design-system/` — `tokens.json` (colours, type, spacing, radius), `README.md` (brand book + wording rules), `components/*/README.md`. Tailwind theme must map 1:1 to `tokens.json`
- Brand assets (logo, favicon, LINE OA icon): `assets/brand/`
- You cannot open claude.ai or Notion links. If something you need is not in the repo, stop and ask the PO
- If code, `docs/PRD.md` and `docs/design/` disagree: stop and ask the PO. Do not pick one silently.

## 1. What we are building

Site map (work order section 5): `/` learning home · `/pariyatti` · `/patipatti` · `/pativedha` · `/knowledge/*` (หอไตร) ·
`/library/[corpus]/[ref]` · `/ai` · `/search` · `/giving/*` · `/liff/*` · `/login` `/signup` `/welcome` `/me` `/me/giving`
`/me/account` · `/support` · `/about` `/methodology` `/changelog` `/contact` `/privacy` `/terms` · `/admin/*` (giving under
`/admin/giving/*`). Old root giving paths (`/needs`, `/temples`, `/report`, old `/admin/*`) redirect permanently.
Built and switched off (owner 2026-12-24): `/pativedha/board/*`, `/me/board`, `/admin/board` (ลานสนทนา, `BOARD_ENABLED`) and
`/pativedha/live/*`, `/admin/live` (ห้องสนทนาสด, `LIVE_ENABLED`). Off = 404, no link anywhere, and the api refuses.

Learning-side rules (work order section 3): never write scripture, doctrine, legal or financial content yourself — keep the
`[ช่องว่าง]` placeholders; no scripture import without the owner's phrase "อนุมัติคำสั่งตรวจคัมภีร์"; no ARNON branding,
footer or accounts; no real teacher names; no scores or streaks; practice pages never give health advice and show the
1323 / 1669 hotlines; external services (arnon.online corpus, AI, search) sit behind interfaces with fakes until the PO
chooses a provider.

### ลานสนทนา and ห้องสนทนาสด (under ปฏิเวธ)

`docs/PRD.md` §15 and §16 hold the owner's decisions (§15.2, §16.2); assumptions are MO-11 and MO-13 in
`docs/DECISIONS_PENDING.md`. The decisions are rules, like section 2. The ones a change is most likely to break:

- Both stay behind their switch, and `SITE_MODE=preview` forces them off. In production neither app starts with a switch on
  while a lawyer's text is still a `[ช่องว่าง]` (`BOARD_TEXTS`, `LIVE_TEXTS` in `packages/shared`): never write those texts
- A post's status changes only in `domain/board-state-machine.ts`; a room's status and every seat in it only in
  `domain/live-state-machine.ts`. Every moderator decision and every host action writes an `AuditLog` row
- No count of อนุโมทนา, no rank, score or streak, on any page or in any public api answer. Who reported a post or a person
  is in no answer at all
- Pictures, sound and video links wait for a moderator; plain text shows at once. Limits come from env only, none is built in
- Tags inside sound files are taken out before a file is kept, in the api itself; a file that cannot be cleaned is refused
- A room that has not opened can be cancelled, never reopened. A full room refuses listeners at the api and at the sound
  provider, sends nobody out, and has no waiting list
- Live rooms record nothing: no recording, export or transcription call to the sound provider, ever (a test in each app
  fails on one). The right to speak is given by the api at the sound provider, never by a token and never by hiding a button

### Before the site opens

- `docs/GO_LIVE.md` (what is missing, by who has to bring it) is written by `node scripts/go-live-check.mjs`, never by hand. A
  new blank, stand-in or hidden part goes into the tables of `scripts/go-live-lib.mjs`; a test fails until it does
- A sentence, button or link must not promise a part that `visibility.ts` or a switch keeps hidden (`lib/hidden-parts.ts`)
- A new page runs without inline scripts (nonce, `lib/csp.ts`). Only a page that shows nothing of a member may be added to the
  list in `lib/inline-scripts.ts`

### Giving (the original MVP = Sangha Needs Board)

Verified temples and monks post specific needs (a Need). Donors chip in any amount. Money goes **directly** to the temple's (or partner foundation's) bank account. The temple uploads proof. A Need closes only with proof.

Principle: every Need has an identity, every donation has a source, every outcome has a verifiable destination.

**Out of MVP — do not build:** marketplace, online alms (ตักบาตร), sanghadana shop, recurring giving, CSR portal, mobile app, payment gateway, multi-country. Anything without real content is **hidden** — never "เร็ว ๆ นี้" / coming-soon tiles (work order section 3 replaced the old rule).

## 2. Non-negotiable constraints

These are architecture rules. Code that breaks one is a bug, whatever the ticket says.

| # | Rule | Enforced where |
|---|---|---|
| C1 | A Need is published only after: abbot endorsement → Verifier approval | `needs` state machine in api |
| C2 | Receiving account must be the temple's or a partner foundation's. Never a person's or a monk's account | Temple/Account validation + Verifier checklist |
| C3 | Steward (ไวยาวัจกร) authority is recorded with evidence (appointment letter) | Temple onboarding |
| C5 | **The platform never holds or moves money.** No payment gateway, no wallet, no payouts | No such module exists. Do not add one |
| C6 | Health data (medical docs, conditions) is private: Verifier-only, private bucket, never in public fields, never in logs | Storage + DTOs + logging |
| C7 | Tax-deductible label only when the receiver is e-Donation enrolled. Never claim tax deduction generically | `taxDeductible` derived from receiver, not user input |
| AO | `Donation`, `Proof`, `AuditLog`, `VerificationDecision` are **append-only**. No UPDATE/DELETE. Corrections are new rows referencing the original | DB constraints (raw SQL migration: revoke UPDATE/DELETE, or triggers) + service layer |
| SM | Need status changes only through the state machine in the api. Frontend never sets status | `NeedStateMachine` service |
| 2P | Changing a receiving account and approving an abbot's identity require 2 different Verifiers | api |

## 3. Domain glossary

| Term | Meaning |
|---|---|
| Need | One specific requirement of a temple. Types: `FINANCIAL`, `MATERIAL` (funded as money in MVP), `SERVICE` (display only, no money) |
| Temple | วัด / สำนักสงฆ์ / ที่พักสงฆ์. Must be verified before any Need |
| Monk | พระภิกษุ / สามเณร, identity-verified (ใบสุทธิ) and linked to one temple |
| Steward | ไวยาวัจกร / กรรมการวัด, appointed by the temple |
| Abbot | เจ้าอาวาส — endorses Needs and new members |
| Verifier | Platform team member (admin) |
| Proof | Receipt / delivery photo uploaded by the temple after a Need is funded |
| Receiver | Temple account or partner foundation account; carries e-Donation status |

## 4. Need lifecycle

```
DRAFT → ENDORSED → VERIFIED(OPEN) → FUNDED → FULFILLED → CLOSED
          ↘ REJECTED      ↘ CHANGES_REQUESTED → (back to DRAFT)
VERIFIED(OPEN) → EXPIRED (deadline passed, not fully funded)
```

- OPEN auto-moves to FUNDED when confirmed donations ≥ target. Donations stop at target.
- FULFILLED requires at least one Proof (receipt mandatory; delivery photo mandatory for MATERIAL).
- CLOSED is set by a Verifier after checking the Proof. Donors are notified on LINE.
- Proof deadline: 30 days after FUNDED (configurable). Overdue → temple is blocked from creating new Needs. 60 days → escalation flag.

## 5. Roles

| Role | Channel | Can | Cannot |
|---|---|---|---|
| Donor | Web + LIFF | browse, donate (upload slip), follow temple, see own history | see health data |
| Monk | LIFF | create Need, track own requests, edit when changes requested | approve anything, receive money |
| Steward | LIFF | create Need, upload Proof, manage temple profile | approve own Need |
| Abbot | LIFF | endorse Needs, approve members, issue invite codes | receive money |
| Verifier | /admin | verify temples/identities/Needs, resolve slips, close Needs | edit donations or audit logs |
| Board moderator (`BOARD_MODERATOR`) | /admin | check the queue of ลานสนทนา (approve, ask for changes, hide); schedule live rooms, cancel those that have not opened, appoint and revoke hosts | decide on their own post, see who reported, open the giving pages |
| Live host (`LIVE_HOST`, on a member account) | Web | open the rooms given to them; allow to speak, mute, invite down or out, hand over, close | schedule rooms, see who reported |

Choosing the monk/temple role in L0 does **not** grant it. It needs a temple invite code or the temple's approval, then identity verification.

## 6. Stack

- pnpm workspaces + Turborepo
- `apps/web` — Next.js (App Router), TypeScript, Tailwind, shadcn/ui. Serves the whole Matchima.org site, LIFF routes (`/liff/*`), and `/admin`
- `apps/api` — NestJS + Fastify, TypeScript. All business logic, state machine, money records, LINE webhooks, cron jobs
- `packages/shared` — Zod schemas, types, enums (Need status, roles). Both apps import from here; never duplicate types
- Prisma + PostgreSQL (on Luna, next to Terra). Raw SQL migrations for append-only constraints
- Auth: LINE Login (LIFF) → api issues its own JWT. Admin: email + 2FA
- Storage: S3-compatible API (R2 was the plan; provider open, MO-9-3). Two buckets: `public` (proof, photos) and `private` (identity docs, medical docs; signed URLs, short expiry)
- LINE Messaging API: notifications + per-user rich menu linking (donor menu vs sangha menu)
- Slip verification: behind an interface `SlipVerifier` so the provider can be swapped. Provider not chosen yet — ask PO
- Live sound (ห้องสนทนาสด): LiveKit, the open source server, self-hosted, behind `LiveAudioProvider` in the api (owner
  2026-12-24), with a fake for tests. Where the real server stands is not decided (`docs/DEPLOY.md` §8)

Hosting (PO, 2026-12-13, DECISIONS MO-9-1): **Terra**, the same box as burapha.org, deployed by the burapha umbrella's
core v2. Since 2026-12-18 (owner) the deploy files live HERE in `platform/` (deploy.yml, compose, env key names, nginx
vhost, pg-backup; `platform/README.md`); the umbrella keeps core and Terra's shared lists (ports, deploy user, vhost tool)
and reads `platform/deploy.yml` from the clone at `~/Repositories/Matchima`. Local CI: `scripts/ci-local.sh`; the owner
merges `platform/` changes. nginx behind Cloudflare → web container; the api is reached only inside the compose network.
PostgreSQL on Luna; S3-compatible storage not chosen yet (MO-9-3). The Vercel, Railway and Neon projects created on
2026-12-12 are kept, unused. `SITE_MODE=preview` (MO-9-2) opens the site read-only before the real providers exist.
Portability rules:
- api and web each have a `Dockerfile` with targets `dev` and `prod` (Platform Standard v1); all config via env vars
- Do not use Vercel KV / Postgres / Blob or any provider-only SDK in business code

## 7. Coding rules

- Business logic lives in api services. Next.js does UI and calls the api; no direct DB access from web
- Validate every input with the shared Zod schema at the api boundary
- Money: integer satang (`amountSatang: Int`), never floats. Currency THB only
- Every state change and every Verifier action writes an `AuditLog` row in the same transaction
- Never log request bodies that may contain documents, slips or health data
- Thai is the primary UI language. Keep strings in one place per app (i18n-ready), even if only `th` exists
- Tests: unit tests for the state machine, donation totals, and permission guards are required before a PR is done
- Small PRs, one module at a time. Each PR description lists which constraint(s) it touches

## 8. When to stop and ask the PO

- Anything touching who can receive money, who can publish, or what donors see about a monk/temple
- Any new third-party service, cost, or data leaving our systems
- Wording shown to monks or abbots that implies a request for money (Vinaya-sensitive)
- Any conflict between this file, `docs/PRD.md` and `docs/design/`

## 9. Definition of done

- Matches the board it implements in `docs/design/matchima-org/screens/` at desktop, iPad (820) and mobile (390); header and logo are the same size on every page (desktop 72px, mobile 56px, icon 30px, wordmark 21px); below 768px deep pages show the title bar in place of the logo, as their phone boards do (owner 2026-12-21, DECISIONS MO-10-39)
- Constraints in section 2 hold, with tests where listed
- Lint, typecheck and tests pass in CI
- PR notes: screens implemented, constraints touched, open questions for PO
