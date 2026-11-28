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
