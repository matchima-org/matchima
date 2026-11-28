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
