# Decisions pending PO review

Every assumption made during the autonomous MVP build (`docs/BUILD_MVP.md`). Rule used when unclear: pick the option that is **safest for donors and monks and easiest to change later**.
Format: **Question** · **Chosen** · **Why** · **How to change**. Items marked ⚑ are the ones most worth the PO's time.

## Phase 0 — Monorepo

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P0-1 | Which major versions? (Next 16, Nest 12, Prisma 8-rc, TS 7, Tailwind 4 are "latest" on npm today) | Next 15.5, React 19.1, Nest 11, Prisma 6.19, TypeScript 5.9, Tailwind 3.4, ESLint 9, Zod 4 | Mature, well-documented majors; Prisma "latest" is a release candidate; TS 7 (native compiler) is not yet supported by ts-jest / Nest CLI | Bump in each `package.json`; Tailwind 4 needs the config moved to CSS `@theme` (generator in `scripts/tokens-lib.mjs` is the single place to adapt) |
| P0-2 | MinIO for local S3 (BUILD_MVP §1) | **SeaweedFS 4.50** (`chrislusf/seaweedfs`) in `compose.dev.yml` (was `docker-compose.yml`), host port **9100** | MinIO no longer publishes Docker images (pull access denied on Docker Hub and quay.io). SeaweedFS is Apache-2.0 and speaks the same S3 API; code only uses `@aws-sdk/client-s3`, so R2 in production is unaffected. Port 9000 was reset by something on the dev machine | Replace the `s3` service; only `S3_ENDPOINT` / `S3_PUBLIC_BASE_URL` change |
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
| P3-7 | Admin 2FA | TOTP (RFC 6238, any authenticator app); admins are created with `pnpm --filter @matchima/api admin:create` which prints the otpauth URI | BUILD_MVP: no email provider needed | — |
| P3-8 | Password hashing | `bcryptjs` (cost 10) | Pure JS, no native build on Railway; adequate for a handful of admin accounts | swap for argon2 if admin count grows |
| P3-9 | Dependency pin | `@fastify/middie` overridden to 9.3.5: 9.3.8+ pulls ESM-only `path-to-regexp@9`, which crashes `require()` on Node 22 | Without it the api cannot start on Node 22 | `pnpm-workspace.yaml` `overrides` |

## Phase 4 — API

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P4-1 | Bucket for an upload | Decided **server-side from `purpose`** (identity / health / passbook / slip → private). Client cannot choose. File type is sniffed from bytes; images are re-encoded (EXIF/GPS stripped, max 2400 px) | C6 | `modules/documents/purposes.ts` |
| P4-2 | Account number on the give screen | Shown **in full** (it is the temple's / foundation's juristic account, so donors can transfer without the QR). Personal accounts can't exist (C2 + DB CHECK) | UI-Mobile-Give shows the account | `GiveIntent.receiver.accountNumber` |
| P4-3 | Public list sorting/filtering | Done in memory over at most 500 OPEN Needs | Pilot has tens of Needs; keeps the `remaining` sort simple. Move to SQL view when > 500 | `PublicService.listNeeds` |
| P4-4 ⚑ | Slip arriving after the Need is FUNDED or EXPIRED (donor paid just before it filled) | **Accepted and queued for review** (OVER_TARGET); a Verifier can record it because the money already reached the temple. Surplus then follows D4 | The money is real; refusing the slip would hide it | `DonationsService.SLIP_STATUSES` |
| P4-5 | Over-target at QR time | `give` refuses amounts above the remaining amount (422) | CLAUDE.md §4 "Donations stop at target" | `assertCanGive` |
| P4-6 | Abbot RETURN / DECLINE | Recorded as `NeedEndorsement`; Need stays DRAFT (not a state-machine status), creator can edit and resubmit | PRD lifecycle has no "returned by abbot" state | `SanghaNeedsService.endorse` |
| P4-7 | Editing after Verifier "ขอแก้ไข" | Edit triggers REVISE (CHANGES_REQUESTED → DRAFT) and the Need must be **endorsed by the abbot again** | Abbot vouches for the content that is published | `SanghaNeedsService.update` |
| P4-8 | Receiver approval at Need approval | The temple's *current, verified* receiver is snapshotted onto the Need when the Verifier approves. Later receiver changes (2P) affect only new Needs | Donors of an open Need keep the account they saw | `AdminService.decideNeed` |
| P4-9 | Temple registration approval | One Verifier approves the temple + its own receiving account together; account name must look institutional (วัด / มูลนิธิ / สำนักสงฆ์ …). Later account **changes** require 2 Verifiers | CLAUDE.md 2P covers *changing* the account | `AdminService.decideTemple` |
| P4-10 | Report "health data exposed" | Pauses the Need immediately regardless of `POLICY_REPORT_AUTO_PAUSE`; other reasons pause only when the flag is on (default off) | C6 harm is immediate | `AdminService.report` |
| P4-11 | Audit CSV | Max 10 000 rows per export, UTF-8 BOM (Excel + Thai), formula-injection escaped; the export itself is audited | A5 | `AdminService.auditCsv` |
| P4-12 | Fake slip verifier input | Reads amount/ref/account from the **file name** (`slip_amt-300.00_ref-ABC123.jpg`) | Lets demo + e2e drive every branch without a provider | `FakeSlipVerifier` |
| P4-13 | Proof that does not yet satisfy the rules (e.g. MATERIAL without delivery photo) | Rows are stored (append-only) and the response says what is missing; the Need moves to FULFILLED when complete | Steward may upload in several sittings | `SanghaNeedsService.submitProof` |

## Phase 5 — Donor web

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P5-1 ⚑ | Design shows "ลดหย่อนภาษีได้" badges in **bodhi green**; design README says bodhi is only for "ตรวจสอบแล้ว" | Tax badge uses the **kasaya-deep outline** (`info` tone). Green stays reserved for verified/proof | README rule is explicit; a tax label is a fact about the receiver, not a verification | `components/ui/badge.tsx` |
| P5-2 | Colours `#E6DFD0` (photo placeholder) and `#F3EDE1` (section / selected amount) are not in `tokens.json` | Replaced with `ground` + `line` outline (the brand book's placeholder spec) and `surface` | Tailwind theme must map 1:1 to tokens | add tokens if the PO wants them |
| P5-3 ⚑ | UI-Web-About says "ระบบจะ**พัก**รายการระหว่างตรวจสอบ" after a report; `POLICY_REPORT_AUTO_PAUSE` default is off | Copy changed to "ทีมตรวจจะพิจารณาและพักรายการหากจำเป็น" (health-data reports always pause, P4-10) | Copy must match behaviour | `i18n/th.ts` `about.reportBody` |
| P5-4 ⚑ | About page "ผู้ร่วมกำกับดูแล" (monk advisor, legal adviser, partner foundation) and platform fee (D5) | Shown as "รอประกาศ" and "ไม่หักจากยอดร่วมบุญ" | Names not in repo; fee is 0 by config | `i18n/th.ts` |
| P5-5 | Home "ใกล้ครบกำหนด" grid | Shows the 6 nearest deadlines (urgent first), not strictly ≤ 7 days | Pilot data is sparse; an almost-empty grid looks broken | `app/page.tsx` |
| P5-6 ⚑ | Pages without a hi-fi screen: `/temples` (header link "วัดในเครือข่าย"), `/report`, `/login`, `/privacy`, `/terms`, `/contact`, 404/error | Built from Design System parts; legal pages are marked as drafts | Design README: use existing components and tell the PO | — |
| P5-7 | Category filter | Multi-select (checkboxes) as in UI-Web-Needs; api `category` accepts a comma list | Design | `NeedListQuery` |
| P5-8 | Mobile "โหลดเพิ่ม" | Link to the next page (server-rendered), not infinite append | Works without JS; simpler | `app/needs/page.tsx` |
| P5-9 | Web session | BFF: api tokens in httpOnly SameSite=Lax cookies; browser mutations go through `/bff/*` with a double-submit CSRF header + Origin check; web never calls the DB | CLAUDE.md §7 | `lib/session.ts`, `app/bff` |
| P5-10 | Sharing | "แชร์ทาง LINE" uses LINE's public share URL (user-initiated link, no SDK/tracking) | No third-party script | `share-buttons.tsx` |
| P5-11 | OG image font | IBM Plex Sans Thai Looped SemiBold TTF (SIL OFL) committed in `apps/web/assets/fonts` with its licence | OG renderer can't use woff2 or Google Fonts at runtime | — |
| P5-12 | Need evidence (invoice/quotation) | Listed as links under the gallery, not shown as photos | Evidence may be PDF | `app/needs/[id]/page.tsx` |
| P5-13 | Account number on the QR card | Full juristic account number shown under the QR (P4-2) | Donors without QR support can transfer manually | `give-flow.tsx` |

## Phase 6 — LIFF (lay + sangha)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P6-1 ⚑ | UI-M0 offers "เจ้าอาวาส", but the api only lets abbots in through temple registration (T0) | Choosing เจ้าอาวาส in M0 shows a link to "ลงทะเบียนวัด". An abbot of a temple already registered by its steward has **no path yet** | Abbot identity needs 2 Verifiers (2P); adding an "abbot joins existing temple" path changes who can endorse → PO decision | `onboarding.service.ts` requestToJoin |
| P6-2 ⚑ | UI-Mobile-MonkRequest has no deadline or reason field, but a Need requires both | Deadline = today + 30 days; reason = the detail text, or the subject when empty. Abbot and Verifier see both | Keeps the monk form as designed | `components/liff/request-form.tsx` |
| P6-3 | Monk quick picks → category/type | ยาสามัญ, ของใช้, ผ้าไตรจีวร, ผ้าอาบน้ำฝน → SUPPLIES/MATERIAL; อุปกรณ์เรียน → OTHER/MATERIAL; ค่ารักษา → MEDICAL/FINANCIAL; อื่น ๆ → OTHER/FINANCIAL | No mapping in the design | same file |
| P6-4 ⚑ | Endorsement statement wording ("ยืนยันว่าเป็นความต้องการของวัด") | Used as in UI-T3, recorded as `statementVersion: v1-draft` with every endorsement | Design says the wording needs the monk advisor's review | `endorse-form.tsx` |
| P6-5 | M0 also lets **ไวยาวัจกร** join an existing temple (appointment letter required, C3) | Added a 4th position button | Design shows only monk positions, but stewards of registered temples need a path | `verify-form.tsx` |
| P6-6 | Abbots cannot create Needs (they endorse) | T1 hides "แจ้งความต้องการใหม่" for abbots; api already refuses | An abbot endorsing his own Need would defeat C1 | `domain/permissions.ts` |
| P6-7 | Rich menu tap targets | All tiles open `RICHMENU_BASE_URL` + path (set it to `https://liff.line.me/<LIFF_ID>` with the LIFF endpoint = site root). Lay is the default menu; per-user sangha linking happens on role grant via the notification outbox (Phase 8) using `RICHMENU_SANGHA_ID` | One LIFF app serves both donor and sangha pages | `packages/shared/src/richmenu.ts` |
| P6-8 | Rich menu tile border `#5A2E36` (not a token) | `brand-cream` at 18% opacity | Tokens only | `scripts/richmenu-build.ts` |
| P6-9 | Rich menu PNGs | Committed in `apps/api/assets/richmenu/` (rebuild with `pnpm richmenu:build`) | Deploy runs without a browser | — |
| P6-10 | New dependency `@line/liff` 2.27.2 (web) | Loaded only in the browser, only when not in fake mode | Official LIFF SDK; required for LINE Login inside LINE | — |
| P6-11 | Members see the receiving account as name + bank + last 4 digits only | `GET /v1/temples/:id/profile` never returns the full number | Members don't need it; changes go through 2 Verifiers | `onboarding.service.ts` |
| P6-12 | Silent session refresh | Next middleware rotates the refresh cookie when the 15-min access cookie is gone | LIFF sessions stay open for long | `src/middleware.ts` |
| P6-13 | E2E runs against the dev DB | Each run adds one fresh LINE user + one endorsed Need titled `…e2e-<hex>`; `pnpm db:seed` does not remove them | No reset allowed (BUILD_MVP rule) | use a separate DB for e2e in CI |

## Phase 7 — Admin

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P7-1 | Admin session is a separate cookie `sd_adm` (httpOnly, SameSite=Strict, no refresh) and a separate proxy `/bff-admin` that forwards only `admin/*`, GET/POST, JSON ≤ 64 KB | Verifier token never travels through the donor/LIFF proxy | Narrow blast radius for the most privileged session | `app/bff-admin`, `lib/session.ts` |
| P7-2 | UI-A1 nav items "Need ทั้งหมด" and "มูลนิธิพันธมิตร" not built | Sidebar: queue, identities, slips, overdue, reports, audit | No PRD requirement or api for browsing all Needs / managing foundations in MVP | PO: confirm if needed |
| P7-3 | Reports page (`/admin/reports`) has no hi-fi screen | Built with design-system parts (cards + note + resolve/dismiss) | Reports endpoint exists (Phase 4); Verifiers need a place to act on them | PO/design: add a screen |
| P7-4 | "ติดต่อผู้บริจาค" button in UI-A3 omitted | Slip detail has image, amounts, resolve actions only | The platform has no channel to a donor other than LINE notifications (Phase 8) | PO: confirm |
| P7-5 | Pause/unpause and temple suspension have api endpoints but no buttons in the console | Only available via api | Not in UI-A1…A5; reports with HEALTH_DATA_EXPOSED auto-pause | PO: where should these buttons live |
| P7-6 | Document links open a signed URL in a new tab; each click is a new `document.view` AuditLog row | "เปิดอีกครั้ง" link shown because the URL expires quickly | C6: every view logged | `components/admin/actions.tsx` |
| P7-7 | Approve is disabled until every checklist item is ticked; changes/reject need a note | Same rules re-checked by the shared Zod schema in the api | Checklist is the Verifier's evidence | — |
| P7-8 | Receiving-account change list shows the proposed account name + last 4 digits; full number only in the detail panel | — | Enough to tell requests apart without exposing numbers in lists | — |
| P7-9 | E2E tests reuse one Verifier session per worker | The api's admin login limit (5/min) stays on during tests | Don't weaken rate limits for tests | `e2e/helpers.ts` |
| P7-10 | Overdue screen "ใกล้ครบกำหนด" = due within 7 days | `GET /admin/overdue` returns `{overdue, soon}` | UI-A4 shows the group; PRD gives no number | PO: confirm 7 days |

## Phase 8 — Notifications

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P8-1 | Who gets temple-side messages | Need creator + every active steward (who uploads proof); endorsement requests go to every abbot of the temple | Stewards upload proof; the creator follows the request | `notification-events.ts` `sangha()` |
| P8-2 | When is "proof published" | When a Verifier closes the Need (CLOSED), not when the temple submits (FULFILLED) | CLAUDE.md §4: donors are notified at CLOSED | — |
| P8-3 | Messages beyond the BUILD_MVP list | Added: slip rejected (donor), need expired (temple), proof needs changes (temple), identity approved (user) | Without them the person never learns the outcome | PO: approve or drop |
| P8-4 | Proof reminders | Days 23 / 27 / 30 after FUNDED → "อีก 7 วัน", "อีก 3 วัน", "เลยกำหนด" | Matches policy default `proofReminderDays` | env `POLICY_PROOF_REMINDER_DAYS` |
| P8-5 | Retry policy | Backoff 1 min doubling, max 6 h; DEAD after 8 attempts or on a permanent LINE error (4xx except 409/429) | LINE retry key makes resends safe | `outbox.service.ts` |
| P8-6 | Watching failed messages | `GET /v1/admin/notifications?status=DEAD` + `POST …/:id/retry` (audited). No console page | Ops need it; no hi-fi screen exists | PO/design: add a screen if wanted |
| P8-7 | **Message copy for monks and abbots** | Written to the wording rules (no "ขอเงิน/ขอบริจาค", "ยอดเข้าบัญชีวัด"); tested | Design-system README: final monk/abbot wording is approved by the monk advisor | **PO: send `templates.ts` to the monk advisor** |
| P8-8 | Message format | Plain text with links (no Flex messages) | Simplest, accessible, works on every LINE client | Flex later |
| P8-9 | Switch back to the lay rich menu | Not built | MVP has no role-revoke flow | build with role revoke |
| P8-10 | Verifiers on LINE | Not notified (they sign in by email; queues are in /admin) | Verifiers have no LINE id | — |
| P8-11 | Content stored in the outbox | Need title, amount for the donor's own gift, receiver account name. Never health data. Ops view and logs never show text | PII minimisation | — |

## Phase 9 — Slips & money confirmation

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P9-1 | **Slip whose receiving account is not the Need's receiver** | Can only be rejected ("ไม่นับยอด"); the api refuses both record actions, the console hides them | C2/C5: money that did not reach the temple/foundation account never counts. If a real slip reader misreads the account, the Verifier cannot override | PO: should an override with a second Verifier exist? |
| P9-2 | Who sets REJECTED | Only a Verifier. An identical image is refused at upload (409, nothing stored); every other problem goes to review | A reader error should never silently reject a real gift | — |
| P9-3 | Slip above what is left (or after FUNDED / EXPIRED) | Goes to review (OVER_TARGET). If the Verifier records it, the real amount is recorded and the Need can show more than its target | The transfer already reached the temple; records must match reality. Surplus follows the expired/surplus policy (D4) | PO: confirm |
| P9-4 | Slip on a CLOSED / REJECTED / DRAFT Need | Refused (409 DONATIONS_CLOSED) | Nothing left to fund | — |
| P9-5 | Slip reader provider | Still the fake reader behind `SlipVerifier` | CLAUDE.md §6: provider not chosen | **PO: choose a provider** (cost + data leaves our systems) |
| P9-6 | Missed proof reminders | A reminder is sent only within 2 days of its day; older ones are skipped, not sent late | Stops the hourly job from re-checking every past reminder; avoids a burst of stale messages after downtime | `REMINDER_CATCH_UP_DAYS` in `domain/proof-deadline.ts` |

## Phase 10 — Hardening

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P10-1 | **Delete my account (PDPA)** | Self-service on `/privacy`: anonymise at once (name, LINE link, sessions, roles, memberships, follows, queued messages). Donations / slips / proofs / audit stay (append-only) linked to an anonymous user. Identity and medical files are kept | Append-only rule; files may be needed as evidence | **PO + lawyer: retention period for identity/medical files and for anonymised money records** |
| P10-2 | CSP allows inline scripts | `script-src 'self' 'unsafe-inline'` (+ LINE SDK host) | Next.js App Router inline bootstrap; nonces need middleware work | SECURITY.md open item 1 |
| P10-3 | Sangha members deleting their account | Allowed; roles and membership are revoked. A temple may lose its abbot/steward and must re-invite | PDPA right applies to everyone | PO: confirm, or route sangha deletions through the team |
| P10-4 | KPI definitions (PRD §7) | Verification = approved ÷ (approved + rejected). Funding = funded ÷ published money Needs that funded or expired. Proof = proof within 30 days ÷ Needs whose window ended or that sent proof. Repeat = gave to a **different** Need within 60 days ÷ donors whose first gift is ≥ 60 days old (or already repeated). Time to fund = median days published → funded, per category | PRD gives names and targets, not formulas | PO: confirm formulas; `kpi.service.ts` + views in migration `20261129000000_kpi_views` |
| P10-5 | KPI colours | "Target met" is not green | Design System: green (bodhi) means verified/done only | — |
| P10-6 | `/admin/stats` has no hi-fi screen | Plain tables from Design System parts | Needed for the pilot review | design: add a screen |
| P10-7 | Swagger `/docs` in production | Off unless `API_DOCS_ENABLED=true` | Less attack surface | env |
| P10-8 | Dependency upgrades for `pnpm audit` | sharp 0.35.5, @fastify/static 10.1.11, AWS SDK 3.1169.0, vitest 4.1.12; pins for postcss, effect, deepmerge-ts, content-disposition (CJS). 2026-12-24: parse5 8.1.1 (GHSA-wp8c-jm64-5g84, high), one major above what jsdom 26 asks for; only the unit tests use it, and jsdom reads every design board the same with both | 0 high / 0 critical left. Moderate on 2026-12-24: build and test tooling, and `@line/liff` 2.27.2 (cross-site scripting, fixed in 2.31.1), to be raised before LINE sign-in opens | `pnpm-workspace.yaml` overrides (remove when parents are fixed) |
| P10-9 | Prisma 6 → 7 | Not upgraded (warning about `package.json#prisma` remains) | Major upgrade outside MVP scope; the vulnerable transitive deps are pinned instead | later |

## Phase 11 — Handover

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| P11-1 | Fresh clone could not seed: pnpm 11 does not run `@prisma/client`'s install script | `db:seed` and `admin:create` run `prisma generate` first (as `dev`, `build`, `typecheck` already did) | Fresh-clone DoD | `apps/api/package.json` |
| P11-2 | Empty flags copied from `.env.example` (`API_DOCS_ENABLED=`) crashed the api | Empty boolean = default; a test now loads `.env.example` as committed | Fresh-clone DoD | `config/env.ts` |
| P11-3 | Deploy order and hosting settings | Written in `docs/DEPLOY.md` but **never executed** (no accounts / credentials) | Hard stop: no paid accounts or production deploy | PO: follow DEPLOY.md, report any step that differs |
| P11-4 ⚑ | Launch gate | Donations must not open in production until a real slip reader is chosen and wired (`SLIP_VERIFIER`) | Fake reader trusts the file name | PO: choose provider |

## Rename — Sahadhammika → Matchima (2026-12-08)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| R-1 | New product name | PO decision: **Matchima (มัชฌิมา)**, domain `matchima.org` (+ `api.`, `files.`), LINE OA `@matchima`. Replaced everywhere: UI copy, packages `@matchima/*`, local/CI DB and buckets, docs, design screens, SVG `aria-label` | PO instruction | — |
| R-2 | Meaning of the name (PRD, design-system README) | "มัชฌิมา (ป. มชฺฌิมา) = กลาง, ทางสายกลาง (มัชฌิมาปฏิปทา)" — the old meaning (ผู้มีการประพฤติธรรมร่วมกัน) belonged to สหธรรมิก | Old text would be wrong for the new name | **Confirmed by PO 2026-12-08** (closed; Notion PRD updated) |
| R-3 | LIFF tagline under the name (UI-L0, `th-liff.ts`) | "มัชฌิมา · การเกื้อกูลกันด้วยศรัทธา" (the existing brand tagline from the design-system README) | The old tagline described the old name | **Confirmed by PO 2026-12-08** |
| R-4 | DB function `sahadhammika_forbid_mutation` | New migration `20261208000000_rename_forbid_mutation_fn` renames it; the applied migration is not edited | Editing an applied migration breaks its checksum; triggers bind by OID so AO keeps working | — |
| R-5 | Raster brand files (`assets/brand/*.png`, `docs/screenshots/*.png`) | Brand PNGs are the mark only (no text), unchanged. Screenshots re-generated with `pnpm e2e` on 2026-12-08 (33 of 38 changed; the other 5 LIFF forms show no brand name) | Cannot edit text inside images | Designer: check the LINE OA icon if the mark changes |
| R-6 | Local dev database | `compose.dev.yml` (was `docker-compose.yml`) now creates user/DB `matchima`. An existing local volume still has the old `sahadhammika` user | Postgres init runs only on an empty volume | `docker compose -f compose.dev.yml down -v && docker compose -f compose.dev.yml up -d`, then update `apps/api/.env` from `.env.example` |

## Matchima.org — step 0 · repo (2026-12-11)

Work order `docs/WORK_ORDER_MATCHIMA_ORG.md`. Same rule: safest for users and easiest to change later.

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-0-1 ⚑ | `docs/PRD.md` is a copy of Notion; the work order asks to update it | Added a header note + section **0. Matchima.org** (scope table); sections 1–14 stay as the giving spec. Notion not touched | PRD says Notion wins; I did not edit the PO's Notion page in this run | PO: copy section 0 to Notion, or ask me to |
| MO-0-2 ⚑ | Old `/about` was giving transparency; the route map makes `/about` the site's About page | Transparency moved to `/giving/transparency`. `/about` is the new About page (step 1), so old `/about` links (none sent by LINE so far) now open About, which links to transparency | Route map §5 owns `/about`; a redirect would hide the new page | add a link or swap if PO prefers |
| MO-0-3 | Admin paths | `/admin` → `/admin/giving` (query kept), `/admin/identities` → `/admin/giving/identity` (board UI-A2 name), slips/overdue/reports/stats under `/admin/giving/*`; `/admin/audit` stays (route map) | Route map §5 + board names | `src/lib/legacy-redirects.ts` |
| MO-0-4 | `/temples` (list) and `/report` are not in the route map | Kept as `/giving/temples` and `/giving/report` (old paths redirect) | Existing pages linked from giving pages; removing them loses function | PO: drop or keep |
| MO-0-5 | Links already sent in LINE messages (`/needs/:id`) | Redirect 308 forever; new messages use `/giving/needs/:id` | Old messages stay in users' chats | `LEGACY_REDIRECTS` |
| MO-0-6 ⚑ | TH Sarabun New (reading rooms) is not on Google Fonts | Font stack `"TH Sarabun New"` (if installed) → Sarabun (OFL, self-hosted by next/font) | No new download source without PO; Sarabun is the same design family | PO: approve adding the SIPA TH Sarabun New files to `apps/web/assets/fonts` |
| MO-0-7 | Colours used by the boards but not in `tokens.json` | Added 7 tokens from the Matchima.org theme (`maroon-deep`, `maroon-card`, `maroon-raised`, `kasaya-warm`, `cream-soft`, `sand`, `surface-subtle`) and a `reading` family. Board-only one-offs (`#E6DFD0`, `#F6FAF8` overrides) not added | Tailwind must map 1:1 to tokens | `docs/design-system/tokens.json` + `pnpm tokens` |
| MO-0-8 | Rich-menu paths changed in source | `packages/shared/src/richmenu.ts` updated; images and LINE menus **not** rebuilt or deployed | Work order: never touch real LINE channels | run `pnpm richmenu:build` / `richmenu:deploy` when the owner says |
| MO-0-9 | Logo | The existing `Mark` already is identity B (ธรรมจักรประทีปบัว, `CI-Matchima-Options`), unchanged; lockup sizes change in step 1 | — | — |

## Matchima.org — step 1 · site frame (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-1-1 | Breakpoints for the three board sizes | < 768px mobile (56px header, 4 menus in a bottom bar), 768–1023px iPad (72px header with menus, footer in 2 columns), ≥ 1024px desktop (footer 7 columns) | Boards 390 / 820 / 1440; the iPad board shows the desktop header | `tailwind.config.ts` screens, `site/header.tsx`, `site/footer.tsx` |
| MO-1-2 | Header when signed in | "เข้าสู่ระบบ" becomes "ของฉัน" (→ `/me`); sign-out moves to `/me` and `/me/account` (boards OnlineMeDesktop, MC-Account) | Boards show no sign-out in the header | `site/header.tsx` |
| MO-1-3 ⚑ | Contact form (ContactDesktop) | **Hidden.** The page shows `[อีเมลติดต่อ]` and the report link only | There is no contact address or mail service yet; work order: hide what is not real | Add a mail provider (PO: new service) and the form |
| MO-1-4 ⚑ | Home "ข้อความจากพระไตรปิฎก" quote | **Hidden** (`SECTIONS['home.scriptureQuote']`) | It quotes a real text; no edition is imported or rights-checked | turn on after import is approved |
| MO-1-5 ⚑ | "No real teacher names" needs a list | `src/lib/forbidden-words.ts`: ARNON, arnon.site, arnon.world, เร็ว ๆ นี้, coming soon, University/Academy/สถาบัน/วิทยาลัย and a **starting** list of well-known Thai teachers. Checked over the web source (Vitest) and on rendered pages (Playwright). `arnon.online` stays allowed (it must be named as the source) | Work order §7 asks for an automatic test | PO: add names to the list |
| MO-1-6 | Timer card says "บันทึกเป็นของคุณคนเดียว" | Timer stores **nothing**; that phrase is dropped, "ไม่นับวันต่อเนื่อง" kept | Storing sessions would add personal data with no screen to manage it; no streaks rule | `meditation-timer.tsx` |
| MO-1-7 | Footer language switch "ไทย · English" | Hidden | English / Chinese are hidden until translated (work order §5) | `SECTIONS['lang.en']` |
| MO-1-8 ⚑ | Privacy / terms text | Board structure with `[รอทนาย]` in every section; the MVP draft text was **removed** (it was written by the agent). PDPA export/delete buttons kept on `/privacy` | Work order: lawyer rewrites; no self-written legal text | `i18n/th-site.ts` `legal` |
| MO-1-9 | LIFF L1 disabled tiles (ตักบาตรออนไลน์ …, "เร็ว ๆ นี้") | Removed (the new UI-L1-Merit board has none) | Work order §3 | — |
| MO-1-10 | "ถาม AI" floating button | On every page except `/ai`, `/giving/*`, `/me/giving` | Boards show it on learning pages only | `site/ask-fab.tsx` |
| MO-1-11 | Old giving bottom tab bar (หน้าแรก · ทำบุญ · บุญของฉัน · ความโปร่งใส) | Replaced by the site bottom menu; giving keeps its own sub-menu (step 3). Since 2026-12-24 the giving overview pages show it again below 768px (MO-12-3) | One frame for the whole site (MC-Decisions) | — |
| MO-1-12 | Hero copy "อ่านตัวบทได้ทุกข้อ" while nothing is imported | Kept as designed (it is the board's copy, the site is not deployed) | Changing designed copy is the PO's call | PO: soften before launch if texts are still missing |

## Matchima.org — step 2 · accounts (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-2-1 ⚑ | Work order: "delete *requests*; real deletion only when the owner orders it". The existing `/privacy` page (MVP P10) lets a user anonymise their own account at once | `/me/account` sends a **request** only (`PdpaRequest` PENDING + AuditLog; account untouched). The old `/privacy` self-service anonymise is **left as is** (not removed, its test kept) | Removing a working PDPA right, or deleting data, is the PO's call; no data was changed so this is not a stop | PO: keep both, or remove self-service and process requests in `/admin/members` (step 7) |
| MO-2-2 ⚑ | Consent wording and version | Three checkboxes with `[ถ้อยคำรอทนาย]` / `[เกณฑ์อายุรอทนาย]`; version `v0-draft-2026-12` stored per kind in `Consent` | Lawyer writes the text; a version lets us ask again when the text changes | `CONSENT_VERSION` in `packages/shared/src/schemas/account.ts` |
| MO-2-3 | When consent is stored | On `/welcome`, after LINE sign-in (the signup page passes `?consent=<version>`); nothing stored before sign-in | No account exists before sign-in; we store no anonymous data | `welcome-form.tsx` |
| MO-2-4 | Age check (no data about minors) | Checkbox only, no birth date asked | Asking a birth date would store data we are told not to keep | lawyer's age rule |
| MO-2-5 | `/welcome` board says "ขั้นที่ 1 จาก 2"; step 2 is not designed | One step only (name + LINE switches), no step counter | No board for step 2 | add a board |
| MO-2-6 | `/me` rows without features (lessons in progress, bookmarks, AI history, practice log) | Hidden | Work order: hide what is not real | add rows as features land |
| MO-2-7 | "รายงานผลร่วมบุญ" switch | Honoured for the "รายงานผล" LINE message when a Need closes; "funded" thank-you still sent | The switch names reports; the thank-you is a receipt of the donor's own action | `reportRecipients` in `notification-events.ts` |
| MO-2-8 | Lesson / news switches | Stored only; nothing sends these messages yet | Lessons and news do not exist yet | — |
| MO-2-9 | Language row | Shows "ไทย", no switch | en/zh hidden (MO-1-7) | `SECTIONS['lang.en']` |
| MO-2-10 | LINE Login channel | Code reads its own env (`NEXT_PUBLIC_LIFF_ID`, LINE channel vars); no channel created or changed; dev/e2e use the fake picker | Work order: Matchima's own channel; no real LINE changes in this run | PO creates the channel and sets env |
| MO-2-11 | Existing `FakeSlipVerifier` did not check NODE_ENV | It now throws in production (on use, not at start-up, so the rest of the site still starts) | Run rule: every fake refuses in production | `assertNotProduction` |

## Matchima.org — step 3 · giving (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-3-1 | "สำหรับวัดและพระสงฆ์" link target | `/liff` (sangha work happens in LINE) | No web page for temples is designed | `components/giving/giving-nav.tsx` |
| MO-3-2 | Admin pages the boards do not list (รายงานปัญหา, ตัวชี้วัด) | Kept in the ร่วมบุญ group | They work today; hiding would remove a Verifier tool | `components/admin/nav.ts` |
| MO-3-3 | Admin learning group (ฉบับและสิทธิ์ · หลักสูตร · ถาม AI) and สมาชิก | Added in step 7 when the pages exist | Menu shows only built pages | `components/admin/nav.ts` |
| MO-3-4 | Give page copy "ไม่ถือเงินและไม่หักค่าธรรมเนียม" | Kept from MC-Give; says มูลนิธิ when the receiver is a foundation | True under C5 (platform never touches money) | `th.give.directNote` |
| MO-3-5 | Footnotes about อนุโมทนาบัตร / tax | `[ถ้อยคำรอทนาย]` appended as on the boards | Tax wording waits for the lawyer (C7) | `th.mine.footnote`, `th.give.eDonationNote` |
| MO-3-6 | Before taking real money | Still open in the MVP status below: slip-reader provider (P11-4) and the other pre-launch items | Work order step 3 note | PO |

## Matchima.org — step 4 · หอไตร and reading room (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-4-1 ⚑ | arnon.online connector | Interface `CorpusConnector` in `apps/web/src/lib/corpus` (server-only) with `FakeCorpusConnector`; no network call; refuses in production | Contract, API and rights not agreed; work order forbids real calls and scripture import | Write a real connector behind the same interface once the PO approves; keep source + edition on every text |
| MO-4-1a | arnon.online connector: PO answer (2026-12-13, in the matchima session) + the arnon side's contract (its owner approved, same day) | **Read-only public knowledge API** through `CorpusConnector` (`apps/web/src/lib/corpus/arnon.ts`): GET only, no key, base URL in `KNOWLEDGE_API_URL` (`CORPUS_PROVIDER=arnon`). Reader = Thai royal edition (ฉบับหลวง, 45 volumes, refs `luang-b<v>-<n>`); every text shows edition + source; editions with `canShipText: false` never shown; an edition the API refuses (e.g. MCU, 404) is not fetched another way; editions whose label names a listed teacher are left out (§3); answers cached in memory per `max-age` (1 day), search never cached; one volume expanded per tree (rate limit 10 req/s). Commentaries: none in the corpus, the page says so. Search: lexical, royal-edition hits only. Site stays `SITE_MODE=preview` | – | Done in code; live after the owner's deploy order |
| MO-4-2 | Where the connector lives | web server (read-only content), not the api | No business rules or money involved; keeps the api small. Moving it to the api later only changes `corpus()` | `lib/corpus/index.ts` |
| MO-4-3 ⚑ | Names in the sample data | Pitaka names and volume ranges (board UI copy) are real; every group, text, volume title and edition name is `[…]`; paragraphs say "ไม่ใช่ข้อความจากคัมภีร์" and a banner says the page is sample data | Work order: no scripture, sample text must be obviously fake | Real data replaces the fake |
| MO-4-4 | Reader side tools (ReadDesk* boards: search in volume, dictionary, bookmarks, AI panel, listen, language toggle) | Hidden; text size (2 steps), copy whole text and the source/citation box are built. **Since design parity rounds 5–6:** the rail and its panels are built (search in the page and in the whole Tipitaka, dictionary, marks, AI, reference, type); the dictionary and marks panels say truthfully that they have no data yet. Still not drawn: listen, the layer badge, the search scope "เล่มนี้", highlight and note | Tools without data or storage would be empty; bookmarks would store personal data with no screen to manage it | Add per tool when the feature exists |
| MO-4-5 | "อ่านต่อ · เล่ม ๓๕" and quick search chips on the หอไตร home | Hidden | No reading history is stored; chips name real texts | — |
| MO-4-6 | Permalinks | `https://arnon.in.th/id/<corpus>/<ref>` (constant `IDENTITY_ORIGIN`, test pins it) | Work order: do not change IDENTITY_ORIGIN or `/id/` | — |
| MO-4-7 | Volume spines on mobile | Hidden below 768px; the "รายเล่ม ๔๕ เล่ม" list is linked instead | 45 spines do not fit 390px with 44px targets (TipiVolMapM shows a list) | `knowledge/page.tsx` |
| MO-4-8 | Breadcrumb links | Underlined everywhere (`nav[aria-label='ตำแหน่ง'] a`) | axe link-in-text-block | `globals.css` |

## Matchima.org — step 5 · ปริยัติ ปฏิบัติ ปฏิเวธ (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-5-1 ⚑ | What stays real in the templates | Track names (นักธรรม, ธรรมศึกษา, เปรียญธรรม, บาลี, อภิธรรม), level names, the two ways (สมถกรรมฐาน, วิปัสสนากรรมฐาน) and the lesson stage labels; **all** subjects, lessons, methods, steps, schedules and Pativedha topics are `[…]` | Work order: board samples are layout only; no doctrine written by the agent | Course author fills `src/lib/learning.ts` (or a CMS later, step 7 lists it) |
| MO-5-2 ⚑ | Safety page (PatipattiSafety) symptom list and help steps | Blank `[รายการรอผู้เชี่ยวชาญตรวจ]`; only the hotlines 1323 / 1669 and "no medical advice" line are shown | Health-adjacent wording must be reviewed by a qualified person; no health advice | PO supplies reviewed text |
| MO-5-3 | Track status badges ("เปิดแล้ว", "เปิดเมื่อเนื้อหาพร้อม") | Not shown | Nothing is open yet; a "soon" badge is banned | Show when a track has content |
| MO-5-4 | Exercises, วาทะปริยัติ, practice log, progress | Hidden | Need storage of personal answers/logs; no scores or streaks | Build with a privacy review |
| MO-5-5 | Timer options | 10 / 20 / 30 minutes (PatipattiHome); custom time hidden | Board; custom input not designed in detail | `meditation-timer.tsx` |
| MO-5-6 | Course page "เริ่มคอร์ส · เข้าสู่ระบบเพื่อบันทึก" | Hidden | Nothing is recorded | — |

## Matchima.org — step 6 · ถาม AI and search (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-6-1 ⚑ | AI and search providers | `AskProvider` / `SearchProvider` with fakes in `apps/web/src/lib/{ask,search}`; no network, no keys; refuse in production | Provider not chosen; work order forbids real calls and keys | PO picks providers (cost + data leaving our systems); implement the interface |
| MO-6-2 | Where the AI rules live | `lib/ask/policy.ts`, run before and after any provider: health → refuse + hotlines; "have I / has X attained" → refuse; answers without volume/paragraph/edition → "no evidence" | Rules must not depend on the provider behaving | Tune the keyword lists with the PO; a real classifier can be added behind the same check |
| MO-6-3 ⚑ | Visitor quota "นับต่ออุปกรณ์และ IP" | Decided 2026-12-24 (owner: decide by the boards). A visitor is counted per device (httpOnly cookie, 3 a day, board AskDeskChat) and per address: 30 a day for one address, an IPv6 address by its /64. The address is not kept: the count sits in memory under a hash salted per process, and goes at 00:00 Bangkok time and at a restart. A request from the machine itself is counted per device only. Members: per device, 20 a day | The boards' sentence has to be true. People share addresses (phone networks, offices), so one address gets more than one device; **30 is my number** | The owner may change 30 (`VISITOR_ADDRESS_DAILY`, `lib/ask/address.ts`). With a real provider the counter moves to the api |
| MO-6-4 | AI history (AskDeskHistory), pinning, reporting an answer | Hidden; questions are not stored for anyone | Storing questions is personal data with no deletion screen yet | Build with `/me/account` data tools |
| MO-6-5 | Example questions on /ai and the home page | Board wording kept; with the fake they get "ไม่พบหลักฐาน" | Honest demonstration of the no-evidence rule | — |
| MO-6-6 | Search filters (corpus line, text layer, edition, fuzzy spelling) | Hidden | One sample edition only | Show when real editions exist |

## Matchima.org — step 7 · หลังบ้าน (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-7-1 | Editing courses and editions in the console (MC-Admin-Courses "แก้ไข", "เพิ่มบทเรียน"; MC-Admin-Texts "ดูหลักฐานสิทธิ์") | Read-only lists; no edit buttons | No content store chosen; course text must come from the course author; scripture import needs the owner's approval phrase | Choose where course text lives (api tables or CMS), then add edit screens |
| MO-7-2 ⚑ | Members console actions ("จัดเตรียมไฟล์", "รอผู้ตรวจคนที่ 2 · ตรวจ") | Hidden; the page lists requests and opens one member read-only | Work order step 2: actual deletion only when the owner orders it; export format not decided; the board's 2-Verifier delete flow needs a rule from the PO | PO decides the export format and the delete rule (2 Verifiers?), then build them as audited api actions |
| MO-7-3 | What a Verifier sees about a member | Name, LINE linked yes/no, joined date, status, active roles, notification choices, consent kinds + versions, data requests. Not shown: LINE user id, email, donations, slips | Least data needed to handle a request | Add fields one at a time with a reason |
| MO-7-4 | Audit of member views | `member.requests.view` (list, with count) and `member.view` (entity = user id), same transaction as the read; a failed audit write fails the read | Work order step 7: every view of member data is recorded | — |
| MO-7-5 | `/admin/ai` review queue (MC-Admin-AI) | Shows the rules and an empty state; the counters ("คำถามวันนี้", "% ไม่พบหลักฐาน") are hidden | Questions are not stored (MO-6-4), so there is nothing to count or review | Build with question storage after the privacy review |

## Matchima.org — step 8 · LINE and /support (2026-12-11)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-8-1 ⚑ | Putting the menus on LINE | Not done. Images + definitions are in the repo; `pnpm richmenu:deploy` (owner, real token) uploads them and prints `RICHMENU_VISITOR_ID` / `RICHMENU_MEMBER_ID` / `RICHMENU_SANGHA_ID`. `RICHMENU_LAY_ID` is replaced by `RICHMENU_VISITOR_ID` | Work order: no real channel changes, no Rich Menu upload | Owner runs the deploy, then sets the env vars on the api (docs/DEPLOY.md) |
| MO-8-2 | Member menu "อ่านต่อ · จากที่คั่นล่าสุด", "เรียนต่อ · บทเรียนที่ค้างไว้"; visitor "เก็บที่คั่น" | Tiles open หอไตร and ปริยัติ; visitor tile is "เข้าสู่ระบบ · สมัครด้วยบัญชี LINE" | Bookmarks and lesson progress are not stored; a tile must not promise something missing | Restore the board wording when bookmarks / progress exist |
| MO-8-3 ⚑ | /support slip: who receives and checks it | `SupportReceiver` interface; fake validates and keeps nothing; refuses in production. Done screen says "รอตรวจยอด" with `[ระยะเวลา]` blank | Foundation account, review owner and data retention are not decided; we hold no money (C5) | PO gives the foundation account (must be the foundation's, C2), who checks slips, and how long slips are kept; then build the receiver in the api with audit |
| MO-8-4 | Who may send a support slip | Signed-in members only; visitors see "เข้าสู่ระบบเพื่อแนบสลิป" | A slip is personal financial data; we need an owner to report back on LINE | Allow visitors if the foundation wants anonymous gifts |
| MO-8-5 | Suggested amounts ("[จำนวน 1] [จำนวน 2] [จำนวน 3]") | Hidden; one amount field | Amounts are a foundation decision | Add buttons when the foundation chooses amounts |
| MO-8-6 | Tax / anumodana receipt line | `[ถ้อยคำรอทนาย]` | Tax wording needs the lawyer and the foundation's e-Donation status (C7) | Lawyer text |
| MO-8-7 | Member menu linking moment | When sign-up consent is first recorded; skipped for anyone with an active MONK / STEWARD / ABBOT role so the sangha menu is never replaced | Consent marks a finished sign-up; sangha must keep their tools | Change in `AccountService.consent` |

## Matchima.org — deploy prep · Terra and preview mode (2026-12-13)

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-9-1 ⚑ | Where Matchima.org runs | **Terra** (the box that serves burapha.org) through the burapha umbrella's core v2: production compose, env key names and the nginx vhost live in `infra/projects/matchima/` of burapha-corporation/burapha (owner merges); PostgreSQL on Luna. Both apps get a `Dockerfile` with targets `dev` + `prod`, `GET /health`, a non-root user and logs on stdout (Platform Standard v1); `.dockerignore` at the root. The api image no longer migrates on start: core v2 runs `npx prisma migrate deploy` after a backup. Vercel / Railway / Neon projects created 2026-12-12 are kept, unused | PO answer 2026-12-13 ("ใช้ server เดียวกับ burapha.org", core v2, keep the other projects). One deploy standard with lock, gate and rollback | Back to Vercel + Railway: `docs/DEPLOY.md` §4–5 still describe them; add `prisma migrate deploy` as Railway's pre-deploy command |
| MO-9-2 ⚑ | Opening matchima.org before LINE, storage and the slip reader exist; every fake refused production | **`SITE_MODE=preview`** (default `live`). Relaxes the fake rule **only** for the read-only sample-content fakes (corpus, ask, search: `assertContentFakeAllowed`). Still refused in production in every mode: fake auth, fake slip reader, fake support receiver, memory storage. The api refuses every non-GET/HEAD/OPTIONS request with 403 `PREVIEW_READ_ONLY` before routing; `AUTH_PROVIDER=disabled`, `STORAGE_DRIVER=none` and the fake notifier are allowed only in preview, `JOBS_ENABLED` must be false. The web shows a banner on every page, sends `noindex, nofollow` (meta + header + robots.txt), hides sign-in, shows a "not open in this preview" page (HTTP 200, URL kept) for sign-in, account, admin, LIFF, dev, support, report and give pages, and refuses writes through the proxies | PO answer 2026-12-13 ("เปิดแบบ preview ปิดการเขียน"). Nothing can be written, so no personal data, money record or slip can enter the system; sample content is labelled as sample on the page and by the banner | `SITE_MODE=live` on both apps (and rebuild the web image) once the real providers are set; or close a page by adding it to `CLOSED_PREFIXES` in `apps/web/src/lib/site-mode.ts` |
| MO-9-3 ⚑ | File storage on Terra (proofs, photos, identity documents) | Not chosen. Preview runs with `STORAGE_DRIVER=none` (nothing stored, nothing served) | R2 needs a key with R2 rights (not available 2026-12-13); a bucket on Terra (e.g. SeaweedFS) is a new service on a shared box: PO decision | Choose R2 or a self-hosted S3 on Terra, then set `STORAGE_DRIVER=s3` + `S3_*` |
| MO-9-4 | Closed pages in preview: 404 or a notice | A notice page with HTTP 200 (`/preview-closed`, rewritten so the URL stays), marked noindex | A visitor who follows an old link learns the page exists but is not open; 404 would read as broken. Search engines are kept out by noindex + robots.txt | Return `notFound()` in `apps/web/src/app/preview-closed/page.tsx` |
| MO-9-5 | Giving lists in preview | Open (read-only). With an empty production database they show their empty states; the give button leads to the notice page | Lists are reads; closing them would hide the giving section the design shows | Add `/giving/needs` etc. to `CLOSED_PREFIXES` |

## Matchima.org — design parity round 4 (2026-12-17)

Work order "เก็บงานหน้าเว็บ Matchima.org ให้ตรงกับงานออกแบบ" (branch `fix/design-parity-4`, not pushed). Assumptions made without asking, as the order said:

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-10-1 | Branch base: the order says "from `build/matchima-org`, name `fix/design-parity`" | `fix/design-parity-4` from `fix/design-parity-3` (`0bf19f0` = main `73d092e` + 6 unpushed round-3 commits) | `build/matchima-org` is wholly inside main (0 ahead, 33 behind), so branching from it would drop merged work; `fix/design-parity` already exists as merged PR #6 | Rebase onto the branch the owner names |
| MO-10-2 | Member-only parts on the learning boards (lesson progress, exercises, "วาทะปริยัติ" debate, "เข้าสู่ระบบเพื่อบันทึก" band, practice log card, "เริ่มคอร์ส") | Built and switched off: `learn.member` and `practice.log` in `lib/visibility.ts` (both `false`) | Nothing stores progress or a practice log yet; the order says show only with real data | Turn the key on when storage exists |
| MO-10-3 | Board scores / streaks on PariyattiLevel and PatipattiHome | Not built | Work order rule: no 0–100 scores and no streaks, whatever the board shows | — |
| MO-10-4 | Track order on `/pariyatti` | นักธรรม · ธรรมศึกษา · เปรียญธรรม · อภิธรรม · บาลี (board order) | PariyattiHome lists them in this order | Reorder `TRACKS` in `lib/learning.ts` |
| MO-10-5 | "เริ่มที่ไหนดี" rows | 4 rows (ฆราวาส → ธรรมศึกษาตรี, พระภิกษุ สามเณร → นักธรรมตรี, ทุกคน → บาลีพื้นฐาน, สนใจอภิธรรม → อภิธรรม) linking to the existing tracks | The rows map who the reader is to a track; no course text is written | Edit `pariyatti.where` in `i18n/th-learn.ts` |
| MO-10-6 | FAQ, cautions, course cost and duration, practice safety wording | All `[…]` blanks (`[คำถามที่ n]`, `[ถ้อยคำรอผู้เชี่ยวชาญตรวจ]`, `[รอข้อมูล]`) | Practice and health wording needs a qualified reviewer; cost is the temple's fact | Course author / reviewer sends the text |
| MO-10-7 | Commentary boards (HoTraiAttha) vs the old 3 routes | One page `/knowledge/atthakatha` titled "อรรถกถา · ฎีกา · อนุฎีกา · คัมภีร์ประกอบ"; `/knowledge/tika` and `/knowledge/anutika` redirect (307) to `?type=<kind>#<kind>` | The board is one combined page; the order says the two routes point at their own section | Make the redirects permanent once the owner accepts the page |
| MO-10-8 | "คัมภีร์ประกอบ" type card | Not shown (title keeps the word, as on the board) | The corpus has no such texts; an empty card would be a dead filter | Add a fourth kind when the corpus lists them |
| MO-10-9 | Reader edition picker and ไทย/บาลี switch (TipiTreeReader) | Built from `Doc.editions` the connector returns (`?ed=` keeps the choice across prev/next); the fake has `[ฉบับหลัก]` and `[ฉบับบาลี]`; with the arnon connector it shows only what the API returns | No edition is invented on the web side | — |
| MO-10-10 | Dictionary word page (HoTraiDict) | The word card's meaning and source stay `[…]` (dictionary rights not cleared; the "รอตรวจสิทธิ์พจนานุกรม" box is kept); "ตัวบทที่ใช้ศัพท์นี้" lists matches from the existing `SearchProvider` | Uses of a word are a search of the texts we already show; the meaning is someone else's dictionary | Fill when a dictionary is licensed |
| MO-10-11 | `/giving` heading wording: desktop board "ขาดแคลนจริง", mobile board "ขาดจริง" | One h1 "ร่วมบุญตรงกับสิ่งที่วัดขาดแคลนจริง" at every width (desktop board wording, UI-Web-Home); the two hero blocks draw it large / small and are `aria-hidden` | The order asks for one h1; the desktop board is the fuller wording | Change `th.home.title` |
| MO-10-12 | Browser tab title | `<page> · Matchima.org`, home "Matchima.org · มัชฌิมา", admin "<page> · ทีมตรวจสอบ · Matchima.org", share image alt "รายการร่วมบุญบน Matchima.org" | Order item 20 | `app/layout.tsx` metadata |
| MO-10-13 | `/about` "การตรวจเนื้อหา" body | `[ช่องว่าง]` | Review levels are owner content | Owner sends the text |
| MO-10-14 | `/ai` heading | The visible "วันนี้อยากถามเรื่องอะไร" is the h1 until a question is asked; then a hidden h1 "ถาม AI" stays and the prompt disappears; the rail adds "หอไตร"; question history stays hidden (questions are not stored, MO-6-4) | Board AskDeskHome; one h1 per page | — |
| MO-10-15 | `/search` AI pane (LibSearchDesktop) | A pane "ถาม AI" with one line and a link card that opens `/ai?q=<query>`; no answer is generated on the search page | AI provider not chosen (MO-6-1); an answer from the fake on every search would look like a real summary | Show a short answer when a provider exists |
| MO-10-16 | Proof thumbnails with the memory storage driver (`memory://…`) | Skipped (only `http(s)` addresses are drawn) | Found while running the giving pages locally with seed data: `next/image` threw and `/giving/temples/*` and `/me/giving` returned 500 | — |
| MO-10-17 | Pages closed in preview and data pages (order item 21) | Checked locally with `SITE_MODE` unset (live), fake auth and the seed: `/login` `/signup` `/welcome` `/me` `/me/account` `/me/giving` need detail, temple page, give page. Fixed: proof thumbnails (MO-10-16) and notification rows drawn as switches (MC-Onboard-M, MC-Account). Production `SITE_MODE` untouched | Order item 21 | — |
| MO-10-18 | `/support` parts of MC-Support that MO-8-5 / MO-8-6 had hidden (owner, 2026-12-17: "ปิดส่วนที่ยังไม่ตรง") | QR slot drawn as a blank box `[QR ของมูลนิธิ]` beside the blank account; the "bank app, no cards, no holding money" note as the sand box; checkbox "ต้องการใบอนุโมทนาบัตร [ถ้อยคำรอทนาย]" sent with the slip (`wantsReceipt`; the fake keeps nothing). Amount chips are wired (pick fills the amount; "ระบุเอง" focuses the field) but drawn only when `SUPPORT_AMOUNTS` (`lib/support-account.ts`) has amounts, which is empty | No fake QR code, no invented amounts, no button that does nothing (work order rule); tax wording stays the lawyer's | Foundation gives its account, QR image and amounts |
| MO-10-19 | Dashed "โครงหน้านี้รอเนื้อหา…" note (design parity round 5, owner: "UI ยังไม่เหมือนกัน 100%") | Removed from the ปริยัติ / ปฏิบัติ / ปฏิเวธ hero pages (no board has it); kept on the lesson page, at the bottom, where PariyattiLesson has its own dashed note | Boards are the layout source; the lesson keeps a visible sign that its text is blank (existing e2e `blank-note`) | Remove when the course author's content arrives |
| MO-10-20 | Lesson heading (PariyattiLesson) | Visible h1 "<subject> · บทที่ n"; the lesson title follows in the h1 for screen readers only, and is the visible h2 of stage ๑. One stage is shown at a time (tabs ๑–๔, stage ๑ first); the other panels stay in the page with `hidden` | Board header; one h1 per page that still names the lesson | — |
| MO-10-21 | Track cards on `/pariyatti` | Level chip shortened by dropping the track name ("ตรี · โท · เอก"); the board's "เปิดแล้ว / เปิดเมื่อเนื้อหาพร้อม" badges are not drawn | Every lesson is still blank, so "เปิดแล้ว" would not be true; "เปิดเมื่อเนื้อหาพร้อม" is a coming-soon label (work order §3) | Draw "เปิดแล้ว" on tracks whose lessons have content |
| MO-10-22 | Meditation bell (PatipattiHome) | The `/patipatti` timer rings a bell made in the browser with Web Audio (sine tone, ~3 s, no sound file, nothing sent anywhere) at start and at the end, with the board's line "มีเสียงระฆังเมื่อเริ่มและเมื่อครบเวลา · ใช้ได้ทันที" (the board's "· บันทึกการภาวนาต้องเข้าสู่ระบบ" is left out while `practice.log` is hidden). The home card and the course timer stay silent | Board text promises a bell; no new dependency or asset | Owner may supply a recorded bell |
| MO-10-23 | Parts still different from the boards after round 5 | Not built: `/contact` form (no mail service, a send button would do nothing; MO-9-3 type of provider choice), PariyattiHome / PativedhaHome scripture quote and Pativedha topic chips (need scripture), volume names `[ชื่อเล่ม n]`, member parts (`learn.member`, `practice.log`), language switch (`lang.en`), and the mobile bottom-bar icons (boards disagree with each other; header decision 2026-12-15 stays; **closed 2026-12-17: PO chose the OnlineHomeV3/V3M set for every item — book, seated person, sparkle, books, sign-in — which is what the site already draws; the 13 boards with cap / circles / Dhamma wheel are not followed**) | Rules: no invented scripture, no idle buttons, no coming-soon | Each opens when its data or provider exists |
| MO-10-24 (now MO-12-4) | TipiVolMap chart | The 45 spines from the หอไตร home are drawn above the volume lists from 768px; every spine has the same height and the board's legend "ความสูง = ความยาวโดยประมาณ" is left out | The corpus gives no text length; varied heights would be made-up data | Heights from the corpus when it reports length |
| MO-10-25 | Widths between the boards (owner 2026-12-19: "บางหน้ายังหลุดเรื่อง Responsive") | Header: below 414px the top sign-in / mine button is not drawn (the 21px wordmark, search and ร่วมบุญ fill the row; the bottom menu has the same item). Footer: one row of 7 from 1280px; 1024–1279px brand on its own row, then 6 columns. `/search`: the AI pane is the third column from 1280px; 1024–1279px two columns and the ask card sits in the list, as on phones | Boards are drawn at 390 / 820 / 1440 only; at 320–413 the header overlapped, at 1024 the footer wrapped every label and search results were 300px wide | Change the breakpoints in `header.tsx`, `footer.tsx`, `search/page.tsx` |
| MO-10-26 ✓ | LINE button colour on the login and LIFF boards | `line-green` #06C755 added to `tokens.json` and used for the LINE sign-in button, as on the boards | Boards draw it; white text on it is below WCAG AA contrast for body text | Change the token or the button text colour |
| MO-10-27 ✓ | Give page QR (UI-Web-Give) | All 3 steps shown at once; the QR draws by itself 450 ms after the amount stops changing (no "แสดง QR" button) | The board shows the QR beside the amount without a button | `components/giving/give-flow.tsx` |
| MO-10-28 ✓ | Transparency page 4-number strip | Removed (no board has it); the numbers stay on `/giving` | Boards are the layout source | Put the strip back in the transparency page |
| MO-10-29 ✓ | `/me` tabs | Removed as on MC-Account; "บุญของฉัน" is reached from the first card | Board has no tabs | `components/account/me-tabs.tsx` is kept for reuse |
| MO-10-30 ✓ | Board wording adopted (design parity round 6) | "เปิดหอไตร" → "เปิดในห้องอ่าน" site-wide and three other labels as drawn on the boards; no scripture, doctrine or legal text written | Boards are the wording source for UI labels | `i18n/th-*.ts` |
| MO-10-31 ✓ | New colours on the boards | 8 tokens added to `tokens.json` (sand-deep, maroon-photo, alert-soft, alert-on-dark, line-green, reader-night, reader-night-raised, reader-night-muted); no raw hex in components | Tailwind maps 1:1 to tokens.json | `docs/design-system/tokens.json` + `pnpm tokens` |
| MO-10-32 ✓ | Rich-menu image font | Noto Serif Thai SemiBold (OFL) added under `apps/web/assets/fonts/` for building the images locally; images not sent to LINE | Board headings are serif semibold | Remove the files and the font entry in `scripts/richmenu-build.ts` |
| MO-10-33 ✓ | Dictionary hero note and volumes lead | The dictionary's extra note sentence is not drawn; the volumes lead uses the board's wording | Boards are the layout source | `i18n/th-knowledge.ts` |
| MO-10-34 ✓ | Level pill on `/pariyatti` level pages | No level pre-selected | Selecting one would claim a reader's level we do not know | — |
| MO-10-35 | Parts still different after round 6 | Mobile deep-page title bar built in MO-10-39; iPad stacked TOC in the reader built in MO-10-38; typeahead, original-source links and per-volume contents wait for the corpus; abbot-endorsement thumbnails need an api field | Rules and missing data | Each opens when its data exists or the owner changes the header rule |
| MO-10-36 | Site footer on full-screen app pages (TipiTree, TipiVolMap, AskDeskHome draw none; `site-shell.spec.ts` required it everywhere) | **Owner 2026-12-21: follow the boards.** `/knowledge/tipitaka`, `/knowledge/tipitaka/volumes` and `/ai` show no footer; the spec now asserts the footer is absent on those 3 and keeps the 6-column check on every other page | Boards are the layout source; owner's call | `NO_FOOTER` in `e2e/site-shell.spec.ts` and `footer={false}` on the 3 pages |
| MO-10-37 | Pages that draw their title twice (phone block + desktop hero): `/knowledge/sources`, `/knowledge/sources/[id]`, `/knowledge/tipitaka/volumes` | One screen-reader h1; both drawn titles are `aria-hidden` text (Hero `titleAs="p"`), as on `/giving` (MO-10-11). The volumes h1 is "แผนที่ ๔๕ เล่ม" at every width | One h1 per page (design-parity spec) | `components/site/hero.tsx` |
| MO-10-38 | Reader contents on iPad (TipiTreeReaderPad: at 820 the contents column stacks full width above the text) | 768–1279px: the สารบัญ button opens the contents stacked above the text, full width, with a ซ่อนสารบัญ button; it opens on tap rather than by default so the text stays first. Phones keep the bottom sheet, 1280px+ keeps the side column | Board layout; text first on open | `reader-toc-stacked` in `components/knowledge/reader-app.tsx`, test in `e2e/knowledge.spec.ts` |
| MO-10-39 | Phone header on deep pages (phone boards draw back · page title · search · ร่วมบุญ in place of the logo; CLAUDE.md §9 asked for the same logo header everywhere) | **Owner 2026-12-21: follow the boards.** Below 768px a page that passes `back` to `Shell` gets the title bar as its 56px header (info and legal pages, หอไตร sub-pages, `/library`, learning sub-pages, `/pativedha`, `/ai`, giving need · give · temple, `/me/giving`); section homes, `/me`, `/search`, the lesson and the course keep the logo as their boards do. The reading room has no site header on phones (OnlineRead): its tool bar is the bar. From 768px nothing changes; 768–1023px keeps the back row under the logo | Owner's call; boards are the layout source | `bar` in `components/site/header.tsx`, `phoneHeader` in `shell.tsx`, `PHONE_BAR` in `e2e/site-shell.spec.ts` |
| MO-10-40 | MO-10-26 … MO-10-34 | **Owner 2026-12-21: confirmed as built** (marked ✓) | Owner's call | — |

## Matchima.org — ลานสนทนา (2026-12-24)

Built behind `BOARD_ENABLED` (off) on the owner's order of 2026-12-24, before the lawyer and the foundation answered. The decisions are in
`docs/PRD.md` §15 (numbers below refer to its table 15.2). These are the assumptions made while building.

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-11-1 ⚑ | Which blank texts stop the start (order: rules or consent) | **Any** of the six lawyer texts: rules, media consent, LINE consent, reporter data, appeal, retention. Both the api and the web app exit in production with `BOARD_ENABLED=true` while one is blank | A member is shown all six; stricter than the order, and the texts come from the same lawyer review | `BOARD_TEXTS`, `assertBoardReady` in `packages/shared/src/board.ts`; bump `BOARD_CONSENT_VERSION` when the texts arrive |
| MO-11-2 ⚑ | Limits the owner has not set | Dev and test only: 3 pictures of 5 MB, sound 5 minutes / 8 MB, `BOARD_VIDEO_HOSTS=video.example.com`, 48 h before the reading room. `.env.example` keeps them empty. Empty = that part is hidden on the page and refused by the api. Accepted ranges: 1–20 pictures, 1–10 MB a file (the api's upload cap), 1–180 minutes, 0–8,760 hours | Order: env, never in code | `BOARD_*` in the api env (`docs/DEPLOY.md`) |
| MO-11-3 | `STORAGE_DRIVER=none` hides pictures and sound | Built and unit-tested, but not reachable today: `none` is allowed only with `SITE_MODE=preview`, and preview switches the whole board off. To open with text only, leave the picture and sound limits empty | The existing storage rule was not touched | `apps/api/src/config/env.ts`, `config/board.ts` |
| MO-11-4 ⚑ | Search engines | Every board page is `noindex` | Members' writing is personal and unreviewed; making it findable is hard to undo | `robots` in `apps/web/src/app/pativedha/board/**/page.tsx` |
| MO-11-5 | Hidden while checking and hidden for good | One status `HIDDEN`. With an open report it is "ซ่อนชั่วคราว": the report stays open and a reply leaves a placeholder. A second ซ่อน closes the report ("ซ่อนแล้ว") and a hidden reply is no longer listed | The boards draw both words; the order allows hiding only by a moderator | `domain/board-state-machine.ts` |
| MO-11-6 | A post that was sent back (ขอให้แก้) | Always returns to the queue when sent again, even as plain text. A waiting post whose author removes every picture, sound and link is published at once, unless it had been sent back | The moderator asked to see it again; plain text needs no check (decision 2) | same file |
| MO-11-7 | Editing after publishing | Not possible: only drafts and ขอให้แก้ can be edited. A published post can be deleted and written again | The boards have no edit button on a published post, and an edit would escape the check | `BoardService.ownEditable` |
| MO-11-8 ⚑ | Who moderates | New role `BOARD_MODERATOR` on the existing admin sign-in (email, password, 2FA). A `VERIFIER` gets no board rights by itself; one person may hold both roles. Nobody decides on their own post. A moderator sees neither the giving pages nor the Audit Log | Order: a role apart from the giving Verifiers | `admin:create -- --role BOARD_MODERATOR`; `BoardModeratorGuard` |
| MO-11-9 | Reason for a decision | Required for ขอให้แก้ and ซ่อน, and the poster reads it. A note field was added to the board's card for it | The boards show the poster a reason (`[เหตุผลจากผู้ตรวจ]`), but MC-Admin-Board draws no field to type it | `components/board/decision-form.tsx` |
| MO-11-10 | Queue tabs | รอตรวจสื่อ = waiting posts, oldest first · ถูกแจ้ง = open reports · รอขึ้นห้องอ่าน = public threads with a tag that are not in the reading room yet · ซ่อนแล้ว · อนุมัติแล้ว | Names are on the board, their content is not described | `BoardQueueService.where` |
| MO-11-11 | Reports | One open report per member and post, not on one's own post. The moderator sees the reason and detail but not who sent it; the poster sees nothing. The audit row names no reporter (actor `SYSTEM`) | Decision 13; an identity shown to a moderator could leak | `BoardService.report` |
| MO-11-12 | `/admin/board` on iPad and phone | Works from 390px: one column, rows stacked, the card opens after a row is pressed. Every other admin page stays desktop only | The order asks for 1440, 1024 and 390; only 1280 is drawn | `small` in `components/admin/shell.tsx` |
| MO-11-13 ⚑ | "เผยแพร่ครบ … โดยไม่ถูกแจ้ง" | A thread that was **ever** reported does not enter the reading room by waiting; only a moderator's approval lets it in. An approved thread stays when it is reported later, until a moderator hides it | The safest reading: one report is enough to ask for human eyes, and reports cannot be used to remove an approved thread | `shownInReader` in the same file |
| MO-11-14 | Which threads quote a text | The thread's own tags, matched by text whatever the edition. Tags in replies do not count. The panel shows 10, newest first, and links to the filtered list | A reply can drift from the subject | `BoardService.reader` |
| MO-11-15 | How a tag is stored | Plain text `@<title> <reference>` in the post plus a row that the web server checked against the corpus (at most 20). An unknown reference is refused; while the corpus is down a post with a tag cannot be sent (503) and says so | No scripture is copied; the reference must open in the reading room | `lib/board/write-check.ts`, `lib/board/suttas.ts` |
| MO-11-16 | "ตั้งกระทู้อ้างข้อนี้" | Tags the item nearest the top of the screen | The reader has no selected item | `components/knowledge/reader-board.tsx` |
| MO-11-17 | อนุโมทนา | Not on one's own post. The author gets one notice per post, with no name and no number, and never by LINE. Not written to the Audit Log | Decision 8: nothing that can be counted or ranked | `BoardService`, `BoardNoticesService` |
| MO-11-18 | Numbers that are shown | Replies, threads per room, waiting items in the queue and unread notices. No number of อนุโมทนา anywhere, including the public api (tested) | Boards draw `ตอบ [n]` and `[n] กระทู้`; decision 8 forbids only merit, rank and score | — |
| MO-11-19 ⚑ | Which notices go to LINE | Only when the member switched it on in `/me/board`: results of a check and replies to their thread. The consent version is recorded and audited | Decision 11 | `UserSettings.notifyBoard`; text in `boardNoticeText` (shared) |
| MO-11-20 | Replies are flat | "ตอบกลับ" on a reply moves to the one reply box; a reply notice goes to the thread's author only | The boards draw one level | — |
| MO-11-21 | Consent boxes | The rules box always, for a thread; the media boxes and the blank consent text only when something is attached, also for a reply | A person who writes plain text hands over no media | `components/board/consents.tsx` |
| MO-11-22 | After sending | Published → the thread. Waiting or saved as a draft → `/me/board`, where its status is | A waiting thread is not public yet | `components/board/thread-form.tsx` |
| MO-11-23 ⚑ | Deleting an account (MO-2-1 still open) | `/me/account` keeps sending a request only. The older self-service anonymise now also takes the member's threads, replies and media off the site and removes their saves, อนุโมทนา and notices. Decisions and audit rows stay. The copy of one's data includes the board | Assumption: the board follows whatever MO-2-1 decides | `modules/privacy/privacy.service.ts` |
| MO-11-24 ⚑ | Files after deletion | A hidden or deleted picture or sound stops being served at once (a browser that already opened it may keep it for one minute), but the file stays in the private bucket: no job deletes it | How long to keep it is one of the lawyer's blanks | new job when the period is known |
| MO-11-25 | Where files live | Always the private bucket. The api streams each file after checking the post's status; no signed URL is ever put in a page. A waiting file opens only for its author and the moderators | Hiding must work at once; a signed URL would outlive it | `board-media.service.ts` |
| MO-11-26 ⚑ | Data inside sound files | Stored as uploaded: WebM, Ogg, M4A, MP3 or WAV recognised by content. Tags inside the file (title, artist, sometimes a place) are kept. Pictures are re-encoded, which removes EXIF and GPS | Removing them needs an audio tool, a new dependency | owner decides before opening |
| MO-11-27 ⚑ | Video box | A dark box with the site's name that opens the source in a new tab. The board draws a play bar; no player is embedded and the server never fetches the link | An embedded player sends the visitor's data to a third party and needs a wider CSP | `VideoBox` in `components/board/post.tsx` |
| MO-11-28 | Microphone and CSP | `Permissions-Policy: microphone=(self)` only while the board is on; `media-src` also allows `blob:` for listening before sending | Recording in the browser (decision 6) | `middleware.ts`, `next.config.ts` |
| MO-11-29 | Limits against flooding | Per address and minute: 10 new threads, 20 replies or edits, other writes likewise; stricter than the site's default | The site has no other brake on members' writing | `perMinute` in `board.controller.ts` |
| MO-11-30 | Safety boxes where a board leaves them out | 1323 / 1669 and "ไม่รับรองการบรรลุของใคร" stand on every board page, in the side column (below on a phone) where the drawing has none (`/me/board`) | Decision 14 says every page | `components/board/frame.tsx` |
| MO-11-31 | Widths | Up to 767px the phone boards, 768–1023px the iPad boards (820), from 1024px the desktop boards | Same breakpoints as the rest of the site | — |
| MO-11-32 | Visitors who press ตั้งกระทู้ or open `/me/board` | Go to `/login?next=…` and come back | Same as the other member pages | — |
| MO-11-33 | Preview | `/me/board` and `/admin/board` answer 404 like the rest of the board; the other `/me` and `/admin` pages keep the preview notice | Order: preview forces the board off, and off is 404 | `closedInPreview` in `lib/site-mode.ts` |
| MO-11-34 | Sample data | `prisma/seed-board.ts` runs only with `BOARD_ENABLED=true`: `[หัวข้อกระทู้]`, `[ข้อความ]`, `[ชื่อที่แสดง]`, nothing else | Order: no made-up Dhamma, no real names | — |
| MO-11-35 | Tests with the switch on | `pnpm --filter @matchima/web e2e:board` (`e2e-board/`), and a second pass in `scripts/ci-local.sh` on its own database. The normal e2e runs with the switch off and checks that nothing of the board shows | Both states must stay proven | `playwright.board.config.ts` |

## Matchima.org — second check of every board (2026-12-24)

Owner: "ตรวจ UI ทุกบอร์ดอีกรอบ". All 195 boards were set against the running pages, text by text (position, size, weight), and what did not
match was changed. The points below are where a page differs from its board on purpose.

| # | Question | Chosen | Why | How to change |
|---|---|---|---|---|
| MO-12-1 ⚑ | Phone boards of the information pages (OnlineAbout, OnlineMethodology, LibMethod, OnlineContact, OnlineNotFound) carry other wording than the desktop boards: a นาลันทา vision, "ไม่ออกปริญญา…", law texts, an arnon.in.th address, a contact form | The desktop boards' wording at every width; the layout follows the phone boards. Kept on 2026-12-24 when the owner said to decide by the boards: here two boards disagree, and the phone wording holds what the work order forbids | One text per page, and no legal wording or address of another site without the owner and the lawyer (work order §3) | `i18n/th-site.ts` |
| MO-12-2 | Review levels on `/methodology` | Decided 2026-12-24 (owner: decide by the boards): shown as drawn. `/about` keeps `[ช่องว่าง]` | The board itself says they must agree with D-43 before real use | The owner changes the three definitions if D-43 says otherwise |
| MO-12-3 | Giving on phones (UI-M-Home, UI-M-Needs, UI-M-About, UI-M-MyGiving) | Decided 2026-12-24 (owner: decide by the boards). Below 768px `/giving`, `/giving/needs`, `/giving/temples`, `/giving/transparency` and `/me/giving` show the giving bottom bar หน้าแรก · ทำบุญ · บุญของฉัน · ความโปร่งใส in place of the site's bottom menu, there is no sub-menu row, and the header keeps เข้าสู่ระบบ (from 375px). ทำบุญ opens `/giving/needs` on the web: the board's link goes to the LIFF picker, and UI-M-Needs marks ทำบุญ as its tab. Replaces MO-1-11 for these pages | The phone boards draw it so. วัดในเครือข่าย has no link on a phone, as the boards draw none: it opens from 768px and by its address | `tabs="giving"` on `Shell`; `GivingTabs` in `components/liff/liff-nav.tsx` |
| MO-12-4 | The 45 volumes (replaces MO-10-24) | The shelf on หอไตร repeats the drawing's three decorative heights, standing on a shelf line. The chart on `/knowledge/tipitaka/volumes` has bars of one height and leaves out the board's sentence about length | The corpus gives no text length; heights that read as data would be made up | Heights from the corpus when it reports length |
| MO-12-5 | Colours the boards use without a token | #A85F1E → `kasaya-warm`; #713D0E → `kasaya-deep` for text, and `kasaya-deep` under a maroon veil for the third brown of the shelf; the purple bars → `maroon-photo` at 55% | `tokens.json` is the only source of colour | Add tokens |
| MO-12-6 | LibRef (the permanent reference of a text) | Built 2026-12-24 (owner: decide by the boards) at `/knowledge/ref/[corpus]/[ref]`, the same two parts as arnon.in.th `/id/[corpus]/[ref]`, which is only shown. Not drawn: the other name of a text ("รู้จักกันในชื่อ") and the volume and item in the other editions | The corpus sends neither. No board links to the page, so nothing links to it yet | A link when a board draws one; the missing lines when the corpus sends them |
| MO-12-7 | Parts of the boards with no data behind them | Not drawn: the quotation blocks on the home and ปฏิเวธ pages, the "คัมภีร์ประกอบ" card, the example searches on หอไตร, and the filters by school, layer and edition on `/search` | No scripture before "อนุมัติคำสั่งตรวจคัมภีร์", and nothing invented in its place | They appear when the corpus reports them |
| MO-12-8 | Frame differences kept | Header in one row at 820px; footer links 44px apart on iPad (boards 34px); ไทย · English pill hidden; phone sign-in in the bottom bar (MO-1-1) | Touch size and earlier decisions | — |
| MO-12-9 | `/support` (MC-Support, MC-Support-Done) | One field for the amount; a line with the file types and size under the slip picker; no "ดูประวัติการสนับสนุน" button on the done screen | The board's preset amounts are blanks; a picker that refuses a file must say what it takes; nothing stores the slips yet (MO-8-3), so there is no history to open | Presets when the owner gives the amounts; the history button when slips are stored |
| MO-12-10 | Phone quota note on `/ai` (OnlineAskQuota) | Closed 2026-12-24: the grey box carries the phone board's sentence ("ผู้เยี่ยมชมถามได้วันละ ๓ คำถาม นับต่ออุปกรณ์และ IP · …") | True since MO-6-3 counts per address | — |
