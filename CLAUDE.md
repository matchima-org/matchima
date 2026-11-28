# CLAUDE.md — Sahadhammika

You are the developer on **Sahadhammika (สหธรรมิก)**, a Buddhist giving platform for Thailand.
Product Owner: Non. The PO decides product, legal and UX questions. You decide implementation details inside the rules below.

- Product spec: `docs/PRD.md` (copy of the PO's Notion page; section 11 Decisions Log overrides sections 3, 8, 9)
- **UI design (source of truth for screens): `docs/design/screens/UI-*.dc.html`** — 30 hi-fi screens, read `docs/design/README.md` first (screen → route map, responsive rules, wording rules). They are reference markup: rebuild as React + Tailwind, never paste the HTML
- Design system / CI: `docs/design-system/` — `tokens.json` (colours, type, spacing, radius), `README.md` (brand book + wording rules), `components/*/README.md`. Tailwind theme must map 1:1 to `tokens.json`
- Brand assets (logo, favicon, LINE OA icon): `assets/brand/`
- You cannot open claude.ai or Notion links. If something you need is not in the repo, stop and ask the PO
- If code, `docs/PRD.md` and `docs/design/` disagree: stop and ask the PO. Do not pick one silently.

## 1. What we are building (MVP = Sangha Needs Board)

Verified temples and monks post specific needs (a Need). Donors chip in any amount. Money goes **directly** to the temple's (or partner foundation's) bank account. The temple uploads proof. A Need closes only with proof.

Principle: every Need has an identity, every donation has a source, every outcome has a verifiable destination.

**Out of MVP — do not build:** marketplace, online alms (ตักบาตร), sanghadana shop, recurring giving, CSR portal, mobile app, payment gateway, multi-country. "Coming soon" tiles in the UI are static and disabled.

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

Choosing the monk/temple role in L0 does **not** grant it. It needs a temple invite code or the temple's approval, then identity verification.

## 6. Stack

- pnpm workspaces + Turborepo
- `apps/web` — Next.js (App Router), TypeScript, Tailwind, shadcn/ui. Serves public web, LIFF routes (`/liff/*`), and `/admin`
- `apps/api` — NestJS + Fastify, TypeScript. All business logic, state machine, money records, LINE webhooks, cron jobs
- `packages/shared` — Zod schemas, types, enums (Need status, roles). Both apps import from here; never duplicate types
- Prisma + PostgreSQL (Neon). Raw SQL migrations for append-only constraints
- Auth: LINE Login (LIFF) → api issues its own JWT. Admin: email + 2FA
- Storage: Cloudflare R2 via S3 API. Two buckets: `public` (proof, photos) and `private` (identity docs, medical docs; signed URLs, short expiry)
- LINE Messaging API: notifications + per-user rich menu linking (donor menu vs sangha menu)
- Slip verification: behind an interface `SlipVerifier` so the provider can be swapped. Provider not chosen yet — ask PO

Hosting: web on Vercel, api on Railway (Singapore), DB Neon, files R2. Portability rules:
- api has a `Dockerfile`; all config via env vars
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

- Matches the hi-fi screen it implements (`UI-Web-*` desktop, `UI-M-*` / `UI-Mobile-*` mobile web & LIFF, `UI-L*`, `UI-M0/M2`, `UI-T0–T5`, `UI-RM-*` rich menus, `UI-A1–A5` admin); desktop pages must also work at 390px
- Constraints in section 2 hold, with tests where listed
- Lint, typecheck and tests pass in CI
- PR notes: screens implemented, constraints touched, open questions for PO
