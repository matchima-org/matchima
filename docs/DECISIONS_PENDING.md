# Decisions pending PO review

Every assumption made during the autonomous MVP build (`docs/BUILD_MVP.md`). Rule used when unclear: pick the option that is **safest for donors and monks and easiest to change later**.
Format: **Question** · **Chosen** · **Why** · **How to change**. Items marked ⚑ are the ones most worth the PO's time.

## Phase 0 — Monorepo

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P0-1 | Which major versions? (Next 16, Nest 12, Prisma 8-rc, TS 7, Tailwind 4 are "latest" on npm today) | Next 15.5, React 19.1, Nest 11, Prisma 6.19, TypeScript 5.9, Tailwind 3.4, ESLint 9, Zod 4 | Mature, well-documented majors; Prisma "latest" is a release candidate; TS 7 (native compiler) is not yet supported by ts-jest / Nest CLI | Bump in each `package.json`; Tailwind 4 needs the config moved to CSS `@theme` (generator in `scripts/tokens-lib.mjs` is the single place to adapt) |
| P0-2 | MinIO for local S3 (BUILD_MVP §1) | **SeaweedFS 4.50** (`chrislusf/seaweedfs`) in `docker-compose.yml`, host port **9100** | MinIO no longer publishes Docker images (pull access denied on Docker Hub and quay.io). SeaweedFS is Apache-2.0 and speaks the same S3 API; code only uses `@aws-sdk/client-s3`, so R2 in production is unaffected. Port 9000 was reset by something on the dev machine | Replace the `s3` service; only `S3_ENDPOINT` / `S3_PUBLIC_BASE_URL` change |
| P0-3 | pnpm 11 blocks packages published < 24 h ago | Pinned slightly older versions (`@aws-sdk/*` 3.940, `postcss` 8.5.6, `autoprefixer` 10.4.21) instead of adding exclusions | Supply-chain safety: the release-age gate is a good default | — |
| P0-4 | Tailwind palette | Default Tailwind colours are **removed**; only the 12 design-system colours exist | "Tailwind theme must map 1:1 to tokens.json" — makes off-palette colours impossible | `apps/web/tailwind.config.ts` |
| P0-5 | Node version | `engines: >=20.11`, Docker + CI use Node 22 LTS | Railway/Vercel default LTS | `apps/api/Dockerfile`, `.github/workflows/ci.yml` |

## Phase 1 — Data model

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P1-1 ⚑ | `Donation` is append-only, but a donation goes through "checking slip" → confirmed / rejected | The pending state lives on **`Slip`** (mutable status). A `Donation` row is inserted **only when money is confirmed**. Corrections are `ADJUSTMENT` rows with a signed delta referencing the original (`adjustsId`) — matches UI-A3/A5 "ปรับปรุงยอด 300 → 30" | Keeps AO strict: no row ever changes after it is written | `apps/api/prisma/schema.prisma` (`Slip`, `Donation`) |
| P1-2 | Entities beyond the list in BUILD_MVP | Added `Foundation`, `Session` (hashed refresh tokens), `TempleFollow` ("ติดตามวัดนี้ทาง LINE"), `NeedFollowUp` (UI-A4 "บันทึกการติดตาม"), `PdpaRequest` (Phase 10) | Each is required by a screen or phase | — |
| P1-3 | "VERIFIED(OPEN)" status name | Stored as `OPEN`; `verifiedAt` records when the Verifier approved | One status per state; the timestamp keeps the KPI | `NeedStatus` enum |
| P1-4 | Strength of the append-only guarantee | Triggers block UPDATE, DELETE **and TRUNCATE** for every role; `REVOKE … FROM PUBLIC`. Production should run the app with a DB role that cannot ALTER/DROP (see `docs/DEPLOY.md`) | A table owner can still drop a trigger; only a separate role closes that gap | migration `…_append_only_and_checks` |
| P1-5 ⚑ | `pnpm db:reset` (DoD) | Script exists (`prisma migrate reset --force` + seed). **I did not run it**: Prisma refuses destructive resets started by an AI agent unless the user explicitly consents. I checked the same path non-destructively instead (`migrate deploy` + seed on a brand-new database: OK) | Respect the tool's safety guard | PO: run `pnpm db:reset` once locally to confirm |
| P1-6 | PromptPay target | Only a **13-digit juristic tax id** is accepted (DB CHECK + Zod). Phone-number PromptPay is refused | Phone PromptPay is always a personal account (C2) | `ReceiverAccountInput`, CHECK `receiver_promptpay_juristic` |
| P1-7 | Detecting a personal account name automatically | Heuristic `isInstitutionalAccountName`: must contain วัด / สำนักสงฆ์ / ที่พักสงฆ์ / มูลนิธิ / สมาคม and must not start with a personal title (นาย, นาง, พระ…). The Verifier checklist ("บัญชีรับเงินเป็นของวัด / มูลนิธิ") stays the authoritative check | Cheap first line of defence for C2 | `packages/shared/src/schemas/receiver.ts` |
| P1-8 ⚑ | Retention of identity documents (UI-A2: "เก็บตามระยะที่ทนายกำหนด แล้วลบอัตโนมัติ") | **Not implemented** — waiting for the lawyer's retention period. Documents stay in the private bucket | Deleting identity evidence too early would break C3 audits | Add a scheduled purge job once the period is known |
| P1-9 | Seed admin credentials | Two Verifiers with a shared local password and TOTP secret, printed by the seed, `@example.test` emails | Local demo only; production admins are created by hand (see `docs/DEPLOY.md`) | `apps/api/prisma/seed.ts` |

## Phase 2 — Domain rules

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P2-1 ⚑ | UI-T3 gives the abbot three buttons (รับรอง · ส่งกลับให้แก้ · ไม่รับรอง) but the lifecycle has no abbot-side REJECTED/CHANGES_REQUESTED from DRAFT | **Lifecycle kept exactly as PRD §4.** "ส่งกลับให้แก้" and "ไม่รับรอง" are recorded as `NeedEndorsement` rows (`RETURN` / `DECLINE`); the Need stays `DRAFT` and its submission is cleared, so it is never published. Only `ENDORSE` moves it to `ENDORSED` | PRD/CLAUDE.md win over the design; no new states | Add transitions in `domain/need-state-machine.ts` if the PO wants abbot-side REJECTED |
| P2-2 ⚑ | What happens to an underfunded Need at the deadline (D4, open) | Flag `POLICY_EXPIRED`, default **`USE_FOR_SAME_PURPOSE`** (PRD proposal): OPEN → EXPIRED, then the temple must still submit proof for what was received (EXPIRED → FULFILLED → CLOSED) and the 30/60-day proof clock starts at expiry. `HOLD_FOR_REVIEW` blocks that path until the PO decides | PRD §8 proposal; proof is never skipped | env `POLICY_EXPIRED` |
| P2-3 | SERVICE Needs ("แสดงได้ ยังไม่รับเงิน") have no money, so they can never be FUNDED | SERVICE: OPEN → FULFILLED with a temple report (`Proof.kind = REPORT`) → CLOSED by a Verifier. Donations are refused | PRD §4 table: closing evidence for Service = "รายงานจากวัด" | `need-state-machine.ts` |
| P2-4 | Who may create a Need | Active (approved + identity-verified) **MONK, NOVICE or STEWARD** of a VERIFIED temple. **Not the abbot**: nobody else could endorse it (creator ≠ endorser) | Separation of duties | `domain/permissions.ts` `NEED_CREATORS` |
| P2-5 | Who uploads proof / moves FUNDED → FULFILLED | **Steward only** (CLAUDE.md §5); a monk cannot | Monks do not handle money matters | `permissions.ts`, `need-state-machine.ts` |
| P2-6 | "Temple blocked" after 30 days vs. "temple suspended" | Two different things: **blocked** (system, computed from overdue proof) = cannot create new Needs; recorded once in AuditLog as `temple.blocked_overdue_proof`. **Suspended** (Verifier action, `Temple.status = SUSPENDED`) = also stops donations and hides the temple's open Needs | A late receipt should not freeze donations already flowing to other Needs of the temple | `ProofDeadlineJob`, admin suspend endpoint |
| P2-7 | Proof reminders | Days **23, 27, 30** after FUNDED (UI-A4), env `POLICY_PROOF_REMINDER_DAYS` | Matches the admin screen copy; BUILD_MVP's "7 days / overdue" is covered by 23 (7 days left) and 30 | env |
| P2-8 | A Verifier approving a Need after its deadline | Refused ("วันปิดรับผ่านไปแล้ว"); the creator revises the date | Prevents publishing a Need that cannot receive donations | `need-state-machine.ts` |
| P2-9 | Concurrency | Every transition is an optimistic `UPDATE … WHERE status = from AND version = v`; a lost race returns 409 | Two Verifiers clicking at once cannot double-transition | `NeedLifecycleService` |

## Phase 3 — Auth & roles

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P3-1 ⚑ | UI-T5 says "ผู้ใช้รหัสยังต้องรอ**เจ้าอาวาสหรือไวยาวัจกร**อนุมัติ", CLAUDE.md §5 lists approving members and issuing invite codes under the **Abbot** only | **Abbot only** approves members and issues invite codes (CLAUDE.md wins). Stewards can *see* the member list | Stricter option; the abbot is the one who vouches | `domain/permissions.ts` `assertCanApproveMember`, `OnboardingService.createInvite` |
| P3-2 | Abbot's membership approval vs. "เจ้าอาวาสรับรอง" step of identity (M0) | One abbot action does both: approving a pending member also endorses their submitted identity. The Verifier can act only after that | Fewer taps for elderly abbots; same evidence chain | `OnboardingService.decideMember` |
| P3-3 | Who approves an abbot | No abbot endorsement; **two different Verifiers** (2P) approve the identity, which also approves the abbot's membership. Checklist item "(เจ้าอาวาส) โทรยืนยันกับวัด" is required for abbots, optional for others | PRD §13 | `OnboardingService.decideIdentity` |
| P3-4 | When a sangha role becomes active | Only when **membership APPROVED + identity APPROVED** → a `RoleAssignment` row is granted. The L0 choice is stored as `User.roleIntent` and grants nothing | CLAUDE.md §5 | `ActorService`, `grantIfComplete` |
| P3-5 | Invite codes | 6 digits, valid 7 days, single use, bound to one position (MONK / NOVICE / STEWARD) | UI-T5 copy; single use limits leakage | `PolicyConfig.inviteCodeValidDays`, `InviteCode.maxUses` |
| P3-6 | Token lifetimes | User: access JWT 15 min + refresh 30 days (rotated, hashed in DB, reuse revokes all sessions). Admin: separate secret/audience, 8 h, no refresh, server-side revocable | Short-lived tokens; LIFF re-login is cheap | env `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_DAYS`, `ADMIN_SESSION_TTL_SECONDS` |
| P3-7 | Admin 2FA | TOTP (RFC 6238, any authenticator app); admins are created with `pnpm --filter @sahadhammika/api admin:create` which prints the otpauth URI | BUILD_MVP: no email provider needed | — |
| P3-8 | Password hashing | `bcryptjs` (cost 10) | Pure JS, no native build on Railway; adequate for a handful of admin accounts | swap for argon2 if admin count grows |
| P3-9 | Dependency pin | `@fastify/middie` overridden to 9.3.5: 9.3.8+ pulls ESM-only `path-to-regexp@9`, which crashes `require()` on Node 22 | Without it the api cannot start on Node 22 | `pnpm-workspace.yaml` `overrides` |
