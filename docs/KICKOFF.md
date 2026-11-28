# Kickoff prompt — Sprint 0 (paste into Claude Code)

Read `CLAUDE.md` first. It overrides anything below if they conflict.
Then read `docs/PRD.md` (sections 2, 4, 11, 13) and `docs/design/README.md`.

## Goal
Set up the foundation only. No product screens yet. Stop after each step for PO review.

## Steps

1. **Monorepo scaffold**
   - pnpm workspaces + Turborepo: `apps/web` (Next.js App Router + Tailwind + shadcn/ui), `apps/api` (NestJS + Fastify), `packages/shared` (Zod + types)
   - ESLint, Prettier, TypeScript strict, Vitest/Jest, GitHub Actions CI (lint, typecheck, test)
   - `apps/api/Dockerfile`, `.env.example` for both apps (no real secrets)
   - Tailwind theme generated from `docs/design-system/tokens.json` (colours, radius, spacing) + fonts Noto Serif Thai 600 / IBM Plex Sans Thai Looped 400·600 via `next/font`
   - Copy `assets/brand/favicon*` into `apps/web/public/`

2. **Data model (Prisma) — propose first, do not migrate until PO approves**
   Entities: `User`, `RoleAssignment`, `Temple`, `TempleMember`, `InviteCode`, `Receiver` (account + eDonationStatus), `IdentityVerification`, `Need`, `NeedEndorsement`, `VerificationDecision`, `Donation`, `Slip`, `Proof`, `AuditLog`, `Document` (bucket: public|private)
   - Money as `amountSatang Int`
   - Append-only tables: `Donation`, `Proof`, `AuditLog`, `VerificationDecision` — include the raw SQL migration that blocks UPDATE/DELETE
   - Deliver: `schema.prisma` + an ER summary in the PR description

3. **Need state machine** (`apps/api`)
   - Implement section 4 of `CLAUDE.md` as a pure service with unit tests for every allowed and forbidden transition
   - Every transition writes `AuditLog` in the same transaction

4. **Auth skeleton**
   - LINE Login via LIFF → api verifies the LINE ID token → issues JWT
   - Role guards for Donor / Monk / Steward / Abbot / Verifier with tests
   - Admin email login + 2FA can be stubbed behind an interface in this sprint

## Out of scope for Sprint 0
UI screens, LINE rich menus, slip verification provider, R2 integration (interface only), deployment.

## Sprint 1 preview (do not start yet)
Build UI in this order, one PR per group, matching `docs/design/screens/`:
1. Shared components from `docs/design-system/components/` (Button, Badge, ProgressBar, NeedCard, Input) + web header/footer with the disclaimer
2. Donor web, each page responsive in one route (desktop `UI-Web-*` + mobile `UI-M-*` pair, see responsive rules in `docs/design/README.md`): Home → Needs → Need → Give (QR + slip upload) → MyGiving → Temple → About
3. Sangha LIFF: UI-L0-Role → UI-M0-Verify → UI-Mobile-MonkRequest / UI-T2-NewNeed → UI-T3-Endorse → UI-T4-Proof
4. Admin: UI-A1-Queue → UI-A2-Identity → UI-A3-Slips → UI-A4-Overdue → UI-A5-Audit

## Report back with
- What was built per step, and what you assumed
- Anything in `CLAUDE.md` that was unclear or seemed wrong
- Questions that need the PO
