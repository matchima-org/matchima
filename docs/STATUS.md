# Status — Matchima.org

## Matchima.org build (branch `build/matchima-org`, 2026-12-11)

Work order: [`WORK_ORDER_MATCHIMA_ORG.md`](WORK_ORDER_MATCHIMA_ORG.md), steps 0–8 in one run (PO instruction 2026-12-11),
one commit per step. **Live as a read-only preview on https://matchima.org since 2026-12-13** (Terra, burapha core v2; see the row "First deploy"). Assumptions: [`DECISIONS_PENDING.md`](DECISIONS_PENDING.md)
section "Matchima.org" (⚑ = needs the PO). No hard stop hit unless `docs/BLOCKED.md` exists.

### Baseline before any change (commit `ac4c106`, 2026-12-11)

| Suite | Count | Result |
|---|---|---|
| api — Jest unit + integration (real Postgres) | 242 | pass |
| shared — Vitest | 34 | pass |
| web — Vitest | 13 | pass |
| web — Playwright e2e + screenshots + axe (`pnpm e2e` against `pnpm dev`) | 56 | pass |
| format · lint · typecheck · build | — | pass |
| `pnpm audit --audit-level high` | — | pass (1 low, 5 moderate) |

Note: the Playwright browser had to be re-installed (`npx playwright install chromium`, same version 1.65.1) before the
baseline run; no dependency changed.

### Steps

<!-- STEPS -->
| Step | What is done | Tests after the step |
|---|---|---|
| 0 Repo | Giving moved under `/giving` (home, needs, need, give, temples, transparency, report) and `/admin/giving` (queue, identity, slips, overdue, reports, stats); old paths redirect 308 with query kept (`src/lib/legacy-redirects.ts`); `/admin` → `/admin/giving`; LINE message links and rich-menu paths point to the new paths; 7 colour tokens + reading font (TH Sarabun New → Sarabun) from the Matchima.org theme; `md`/`xl` breakpoints; CLAUDE.md, AGENTS.md, PRD §0 | api 242 · shared 34 · web 16 (+3) · e2e 64 (+8 redirect tests) · format/lint/typecheck/build pass |
| 1 Site frame | One header (72 / 56px, logo 30 + 21px) with 4 menus, search, ร่วมบุญ, sign-in; footer 6 columns (folds on mobile); bottom menu < 768px; ถาม AI button; state blocks (404, ref not found, empty, error, loading); `SECTIONS` registry hides designed-but-empty parts; learning home `/`; `/about` `/methodology` `/changelog` `/contact` `/privacy` `/terms`; banned-word checks (source + rendered pages); LIFF coming-soon tiles removed | api 242 · shared 34 · web 22 (+6: banned words 3, sections 3) · e2e 135 (+71: shell at 3 widths on 17 pages, screenshots + axe + 360px on 8 pages, menus, hidden quote, 404) · format/lint/typecheck/build pass |
| 2 Accounts | `/login` (LINE on Matchima's own channel; fake picker in dev), `/signup` (3 consents, lawyer placeholders), `/welcome` (name + 3 LINE switches, records consent), `/me`, `/me/account` (profile, notifications, giving role, copy / delete **requests**, sign out); api `GET/PATCH /v1/me/account`, `POST /v1/me/consents`, `POST /v1/me/requests` (audited, one open request per kind, nothing deleted); new tables `UserSettings`, `Consent` (additive migration, local DB only); "รายงานผลร่วมบุญ" switch honoured for the close message | api 250 (+8: account 6, slip fake 2) · shared 36 (+2) · web 22 · e2e 161 (+26: account flow 6, shell/screenshots/axe on 5 account pages) · format/lint/typecheck/build pass |
| 3 Giving | Giving pages use the one site frame plus a giving sub-menu (ภาพรวม · รายการร่วมบุญ · วัดในเครือข่าย · ความโปร่งใส · สำหรับวัดและพระสงฆ์); desktop give page (MC-Give: summary left, steps right); desktop บุญของฉัน (MC-MyGiving: 3 stat cards, กำลังตรวจสลิป tab, table; cards on mobile) under the ของฉัน tabs; one grouped maroon admin sidebar; old LIFF coming-soon tiles already gone (step 1) | api 250 · shared 36 · web 22 · e2e 171 (+10: giving sub-menu on 6 pages, learning pages without it, desktop give, desktop my giving, admin sidebar) · format/lint/typecheck/build pass |
| 4 หอไตร | `/knowledge` home (3 pitakas, 45-volume spines, editions, tools), `/knowledge/tipitaka` tree, `/volumes`, reading room `/knowledge/tipitaka/[...path]` (TH Sarabun New, numbered paragraphs, text size, copy, source + edition + `arnon.in.th/id/…` permalink, prev/next), `/atthakatha` `/tika` `/anutika` (one template), `/dict` (waiting for rights), `/sources` + `/sources/[id]`, `/library/[corpus]/[ref]` (external note + down state); mahayana / vajrayana 404 (hidden); `CorpusConnector` + `FakeCorpusConnector` (sample data only, no network) | api 250 · shared 36 · web 27 (+5 connector fake) · e2e 219 (+48: หอไตร flow 6, shell/screenshots/axe on 10 pages, 2 hidden routes) · format/lint/typecheck/build pass |
| 5 Learning | `/pariyatti` → `[track]` → `[level]` → `[lesson]` (4 stages, cite box); `/patipatti`, `/start`, `/safety`, `/[way]/[method]`, `/course/[id]` (timer, nothing stored); `/pativedha` (no attainment checks). Every subject, lesson, method, step, schedule row and safety item is a `[…]` blank (`src/lib/learning.ts`); 1323 / 1669 call links on every practice page | api 250 · shared 36 · web 29 (+2 registry blanks) · e2e 268 (+49: hotlines on 6 practice pages, track→lesson, no scores/streaks, timer stores nothing, shell/screenshots/axe on 10 pages) · format/lint/typecheck/build pass |
| 6 Ask AI + search | `/ai` (question box, examples, quota line; answer with volume · paragraph · edition + link to the reader; "ไม่พบหลักฐาน"; health refusal with 1323 / 1669; attainment refusal; visitor 3 / member 20 per day) and `/search` (results with edition, empty state → ask AI). Rules in `lib/ask/policy.ts` apply to any provider; `AskProvider` / `SearchProvider` with fakes (no network, no keys) | api 250 · shared 36 · web 37 (+8: policy screens health / attainment / missing citations, fake search) · e2e 287 (+19: sample answer with volume · paragraph · edition → reader, no evidence, health + hotlines, attainment, quota 3 then sign-in, ?q= prefill, search hits + empty; shell/screenshots/axe on 3 pages) · format/lint/typecheck/build pass |
| 7 Admin (learning + members) | One sidebar: เรียนธรรม (`/admin/texts` editions + rights level from the corpus connector, scripture import locked; `/admin/courses` read-only view of the course registry, all blank templates; `/admin/ai` rules + empty review list because no question is stored) · ร่วมบุญ (unchanged) · ระบบ (`/admin/members` data requests, `/admin/members/[id]` one member, Audit Log). Api `GET /v1/admin/members/requests` and `/v1/admin/members/:id` write `member.requests.view` / `member.view` to the AuditLog in the same transaction as the read. No export or delete action in the console | api 253 (+3: request list + member view audited, LINE session refused without an audit row) · shared 36 · web 37 · e2e 292 (+5: one sidebar with เรียนธรรม · ร่วมบุญ · ระบบ, import locked, blank course templates, member views raise the audit count, no delete/export button; 5 admin screens added to screenshot + axe) · format/lint/typecheck/build pass |
| 8 LINE + /support | Three rich menus in `packages/shared/src/richmenu.ts` (visitor = LINE default, member, sangha) rendered to `apps/api/assets/richmenu/{visitor,member,sangha}.png`; the api links the member menu through the outbox when sign-up finishes (consent), never over a temple role; sangha linking unchanged. Nothing deployed to LINE (fake notifier). `/support` (MC-Support, -M, -Done): amount → foundation account (blank) → slip, sign-in needed; behind `SUPPORT_ENABLED` (off → 404, nothing links to it); `SupportReceiver` fake stores nothing and refuses in production | api 255 (+2: member menu linked once at sign-up, sangha keeps its menu) · shared 40 (+4: three menus, every tile opens an existing page, visitor menu needs no sign-in) · web 47 (+10: flag off by default, foundation account blank, fake validates + refuses in production, server action 404 / sign-in / amount / file, form states) · e2e 293 (+1: /support 404 and unlinked while off) · format/lint/typecheck/build pass · `/support` screenshots taken once with the flag on locally |
| Deploy prep (2026-12-13) | Hosting moved to **Terra** via burapha core v2 (MO-9-1): `apps/web/Dockerfile` + `apps/api/Dockerfile` with targets `dev` / `prod`, non-root, `HEALTHCHECK` on `/health`, logs on stdout, root `.dockerignore`; web `GET /health`, api `GET /health` (plus `/health/live`, `/health/ready`); the api image no longer migrates on start; prisma CLI moved to runtime deps (same 6.19.3) so `npx prisma` never downloads another version; the api image now copies `@matchima/shared` instead of a link into the build tree (the old image could not start). **`SITE_MODE=preview`** (MO-9-2): api refuses every non-read request with 403 `PREVIEW_READ_ONLY`, `AUTH_PROVIDER=disabled`, `STORAGE_DRIVER=none`, jobs off; web banner, noindex (meta, header, robots.txt), sign-in hidden, closed pages → notice, proxy writes 403, `/support` forced off; only the sample-content fakes may run in production, and only in preview | api 264 (+9: env preview rules 6, read-only api over HTTP 3) · shared 48 (+8: SITE_MODE parsing, content-fake guard, slip guard ignores preview) · web 62 (+15: preview middleware 9, robots 2, banner 3, support off in preview 1) · e2e 293 (live mode unchanged; a second full run on the final tree had 292 + 1 admin-login 401 in `admin.spec.ts` 2P, which passed when rerun: TOTP code read at a 30 s boundary, the check has no window) + **e2e:preview 5** (own server :3100 in preview: banner + noindex on 7 reading pages, 13 closed pages, proxy writes 403, robots.txt, mobile menu) · format/lint/typecheck/build pass · Docker: api + web images build (`prod` and `dev`), run as `node`, healthy; prod images run in `NODE_ENV=production` + preview (api: /health 200, POST 403; web: reading pages 200, closed pages show the notice, `X-Robots-Tag`, robots.txt `Disallow: /`) · `docker-compose.yml` → `compose.dev.yml`; `apps/{api,web}/README.md` + `.dockerignore`; AGENTS.md points to CLAUDE.md (burapha check-structure) |
| First deploy (2026-12-13) | Owner: "ทำเลยตอนนี้" (outside the live window). `cf73ecd` on Terra via `cap production core:deploy project=matchima migrate=1` (burapha `infra/projects/matchima/`): 6 migrations on the new Luna database `matchima`, backup before them, api + web healthy behind nginx (`vhost:create`, Let's Encrypt) and Cloudflare (proxied). `SITE_MODE=preview`: reading pages open, sign-in / giving / admin closed, noindex. `cf73ecd` itself: the e2e admin UI login waits for ≥ 20 s left in the TOTP window and retries once with a fresh code (the 401 flake of the row above) | burapha ci-local PASS on umbrella and matchima `cf73ecd` (api 264 · shared 48 · web 62 · e2e 293/293) · edge from outside: `/` `/knowledge` `/pariyatti` `/giving` `/health` 200, `X-Robots-Tag: noindex, nofollow`, robots `Disallow: /`, `/login` `/admin` `/me` show the closed notice, http → https 301 · **left: `www.matchima.org` has no DNS record and is not on the certificate; roll the Cloudflare token (it was typed into a chat)** |
| arnon.online Tipitaka (2026-12-13; **in code only, not live** — see Known gaps) | Owner: read-only API (MO-4-1a). `ArnonCorpusConnector` + `ArnonSearchProvider` behind the existing interfaces: /knowledge, /knowledge/tipitaka (volumes; the open volume lists its texts), reader `/knowledge/tipitaka/<pitaka>/luang-b<v>[/luang-b<v>-<n>]` with the royal-edition Thai text, item numbers, prev/next, source panel; /knowledge/sources (shippable Tipitaka editions); /library/religion/<ref>; /search (lexical). The sample banner shows only with the fake; a paragraph without a number has no badge; commentary pages say the corpus has none | web 78 (+16: reader paragraphs/numbers/edition/permalink/prev-next, volume path, refused paths make no request, 404 vs 429/5xx/timeout/bad JSON, cache by max-age, shippable + Tipitaka-only editions, teacher-name edition left out, volumes, one-volume tree, library edition choice + closed edition + law refused, empty commentaries, https only, search mapping + no cache + empty query, provider selection) · local run against the live API: every knowledge page 200, no horizontal scroll at 390/820/1440 |
| Design parity round 4 (2026-12-17, branch `fix/design-parity-4`, not pushed) | Pages rebuilt against their boards: `/pariyatti` (dark hero, "เริ่มที่ไหนดี", "สายการศึกษา ๕ สาย", "วิชาที่เปิดเรียน"), track ("สายอื่น"), level ("วิชา", "บทเรียน", "ข้อสอบเก่า"), lesson (4-stage stepper, "ตัวบทที่มา"); `/patipatti` (dark hero with the timer, "ก่อนนั่งครั้งแรก", "แนวทาง ๒ แนว", "ตัวจับเวลา คอร์ส และบันทึก", "คำถามที่ผู้เริ่มถามบ่อย", "ผลของการปฏิบัติตามคัมภีร์"), method ("ข้อควรระวัง", "วิธีอื่น"), course ("ที่มาในพระไตรปิฎก"), 1323 / 1669 kept; `/knowledge/tipitaka` two panes (tree + filter, detail + read), reader edition picker + ไทย/บาลี, `/volumes` "แผนที่ ๔๕ เล่ม", one commentary page (`/tika` `/anutika` → their section), dictionary search + "ตัวบทที่ใช้ศัพท์นี้", source page "สิทธิ์ใช้งาน" + "การแก้ไขที่เราทำ"; `/ai` heading "วันนี้อยากถามเรื่องอะไร", `/search` AI pane; `/about` "การตรวจเนื้อหา" (blank); `/giving` one h1; `/support` QR slot (blank), receipt checkbox (lawyer blank), amount chips drawn only when the foundation sets amounts (MO-10-18); admin pages compared with UI-A1…A5 and MC-Admin-* (no change: hidden parts are MO-7-1 / MO-7-5); tab titles "Matchima.org"; local live-mode check of sign-in / account / giving data pages (proof thumbnails, notification switches). Member-only parts built but hidden (`learn.member`, `practice.log`). Assumptions MO-10-1 … MO-10-17 | api 266 · shared 48 · web 83 (+2: proof thumbnails, support board parts) · e2e 317 (+22 `design-parity.spec.ts`: headings in board order, one h1, no sideways scroll and screenshots at 1440 / 1024 / 390, banned words, "Matchima.org" tab title on 17 pages; tika/anutika sections; hidden member parts; reader edition switch; dictionary uses; custom timer) · format/lint/typecheck/build pass (final tree, local) · the e2e result of record is the one ci-local run on the final sha (owner: "ทำให้เสร็จทั้งหมดก่อนแล้วค่อยเทสรอบเดียว") · earlier local e2e run (dev server, memory storage): 313 passed, 4 failed: `need-closed` ×3 (next dev refuses `memory://` image addresses; passed against the production build) and `admin-screens` C6 health-document popup (memory storage URL never opens a popup; ci-local runs this with S3 storage on 9100, so it needs the ci-local run) |
| Design parity round 5 (2026-12-17, branch `fix/design-parity-5`) | Owner: "UI ยังไม่เหมือนกัน 100%". Lesson page one stage at a time with the board header; blank-page note only on the lesson; track chips short; `/patipatti` timer full-width "เริ่มจับเวลา" with a browser-made bell; start and safety pages two columns (one hotline box); course timer beside the header; pativedha accent note, four cards in a row; home ask + timer side by side from 768px; methodology reviewer role cards; volume map spine chart; หอไตร search under the hero on phones; transparency steps as a list on phones. Still different, by rule: MO-10-23. Assumptions MO-10-19 … MO-10-24 | api 266 · shared 48 · web 83→84 · e2e 317→318 (local: 314 pass; C6 needs S3, need-closed ×3 under next dev, both pass in ci-local) |
| Responsive gaps (2026-12-19, branch `fix/responsive-gaps`) | Owner: "บางหน้ายังหลุดเรื่อง Responsive". Scan of 57 pages (signed in and out) at 16 widths 320–1920: no sideways scroll at 320 on `/knowledge`, `/knowledge/dict` (hero grid `minmax(0,1fr)`) and the reader toolbar; header wordmark no longer runs under search / ร่วมบุญ at 320–413 (MO-10-25); footer and `/search` fit at 1024–1279 (MO-10-25); `/knowledge/sources` table cells no longer break mid-word at 820 | web 84 · e2e +1 (`design-parity.spec.ts` in-between widths) · local: affected specs pass (tree→reader failed once while the dev server compiled the edited reader, passes warm) |
| Design parity round 6 (2026-12-20, branch `fix/design-parity-6`) | Owner: "หน้า UI ยังไม่เหมือนกับแบบที่ส่งให้เลย ทุกหน้า". Audit of all 172 boards against local dev (1,261 gaps), then fixes by page group: shared type scale and hero (dark band from 768px), header member pill, footer, bottom-bar icons, states; home; info pages; account; ปริยัติ / ปฏิบัติ / ปฏิเวธ; หอไตร (tree in two panes, volumes, dictionary, sources, search, library); reader (rail, panels, docked TOC from 1280px, bottom sheets on phones, dark and paper themes); `/ai` full-screen; giving (give in 3 steps); admin; LIFF; rich-menu images rebuilt locally (not sent to LINE). 8 colour tokens added. Assumptions MO-10-26 … MO-10-35 | web 84 · e2e specs updated for the new layouts (6 files) · format/lint/typecheck pass · re-shoot of 169 routed boards: no sideways scroll · e2e of record: ci-local on the final sha |
| ลานสนทนา (2026-12-24, branch `feat/pativedha-board`, not pushed, not deployed) | Owner's order of 24 Dec: the discussion board under ปฏิเวธ, built whole and switched off (`BOARD_ENABLED`, PRD §15). List, thread, writing with pictures, sound (upload or recorded in the browser) and video links, `@` tags from the corpus connector, reports, `/me/board`, the moderator's queue `/admin/board` with the new role `BOARD_MODERATOR`, and the reading room's list of threads. Every decision and report is in the Audit Log and the author is told each time. Two migrations that only add. Assumptions MO-11-1 … MO-11-35, opening steps in `docs/DEPLOY.md` §7. Found on the way and fixed: `/admin/audit` answered 500 once it held a thread's status; a signed-in page asked the api who the visitor is 4–5 times, always with the web server's own address, so members looked signed out as soon as the whole site passed 120 such calls a minute (now one call per page, counted per visitor, and a busy api no longer ends a session) | api 266 → 400 · shared 48 → 72 · web 84 → 149 · e2e 321 → 325 (switch off) · new `e2e:board` 38 (switch on) |
| Second check of every board (2026-12-24, same branch) | Owner: "ตรวจ UI ทุกบอร์ดอีกรอบ". All 195 boards set against the running pages, text by text (position, size, weight), and what did not match was changed: sizes, spacing and order on most pages, the shelf of 45 volumes, the filter panel on `/giving/needs`, the reader's settings, `/support` and its done screen, the loading state, the used-up state of `/ai` on phones. Result per board: `docs/UI_CHECK.md` (83 match, 97 match but for parts hidden by a rule and named there, 11 hidden, 2 replaced by other pages, 2 with no page to set against). Differences kept on purpose: MO-12-1 … MO-12-10 | same runs as the row above |
| Open points decided by the boards (2026-12-24, same branch) | Owner: "ตัดสินใจแทนผมได้เลย ตามแบบ". Giving on phones: the overview pages show the giving bottom bar หน้าแรก · ทำบุญ · บุญของฉัน · ความโปร่งใส and no sub-menu row (MO-12-3). LibRef built at `/knowledge/ref/[corpus]/[ref]` (MO-12-6). Visitors' questions on `/ai` are counted per device and per address, and the address is not kept (MO-6-3); the phone note carries its own board's sentence (MO-12-10). The review levels on `/methodology` stay as drawn (MO-12-2). Kept as it was: the desktop wording of the information pages on phones, where two boards disagree (MO-12-1). `docs/UI_CHECK.md` now: 87 match, 94 match but for named parts, 11 hidden, 1 replaced by another page, 2 with no page to set against | web 149 → 155 · e2e 325 → 335 |
| ห้องสนทนาสด (2026-12-24, branch `feat/pativedha-live` on top of `feat/pativedha-board`, not pushed, not deployed) | Owner's order of 24 Dec: live sound rooms under ปฏิเวธ, built whole and switched off (`LIVE_ENABLED`, PRD §16). LiveKit behind `LiveAudioProvider`, with a stand-in for tests; step zero (what LiveKit can do) passed on all four points. The list and schedule with reminders, the room for listeners, speakers and hosts, the window before speaking, the ended room, and `/admin/live` (schedule, hosts, reports, record of what hosts did). New member role `LIVE_HOST`. The right to speak is given at the sound server by the api, never by a pass; nothing is recorded. A room closes by itself without a host. Two migrations that only add. Assumptions MO-13-1 … MO-13-31, opening list in `docs/DEPLOY.md` §8, tests by hand in `docs/LIVE_MANUAL_TEST.md`. The temple filter of `/admin/audit` leaves the new role out | shared 72 → 89 · api 400 → 472 · web 155 → 271 · e2e 335 → 339 · new `e2e:live` 23. **The browser runs are still to come** |

### Fakes and switches (all refuse to run when `NODE_ENV=production`; corpus, ask and search are allowed in production only with `SITE_MODE=preview`)

<!-- FAKES -->
| What | Interface | Fake | Why |
|---|---|---|---|
| arnon.online corpus | `CorpusConnector` (`apps/web/src/lib/corpus`) | **`ArnonCorpusConnector`** (read-only knowledge API, MO-4-1a) when `CORPUS_PROVIDER=arnon`; otherwise `FakeCorpusConnector`: bracketed names, paragraphs say "not scripture", source + edition on every text, `unavailable` when `FAKE_CORPUS_DOWN=1` or the path contains `unavailable` | contract with arnon.online not agreed; no scripture import (MO-4-1) |
| Ask AI | `AskProvider` (`apps/web/src/lib/ask`) | `FakeAskProvider`: answers only questions containing "ตัวอย่าง" from the fake corpus, otherwise "no evidence" | provider not chosen (MO-6-1) |
| Search | `SearchProvider` (`apps/web/src/lib/search`) | `FakeSearchProvider`: matches the fake corpus titles / sample paragraphs | index not chosen (MO-6-1) |
| ลานสนทนา (PRD §15) | `BOARD_ENABLED` in both apps (`boardEnabled` in `packages/shared/src/board.ts`) | off by default and always off in preview: every board address is 404, nothing links to it, the api refuses. In production neither app starts with it on while a lawyer text is blank. LINE notices go through the fake notifier as before | lawyer's texts, file store and limits (MO-11) |
| ห้องสนทนาสด (PRD §16) | `LIVE_ENABLED` in both apps (`liveEnabled` in `packages/shared/src/live.ts`); `LiveAudioProvider` in `apps/api/src/modules/live/audio` | off by default and always off in preview, as the row above. `FakeAudioProvider` keeps the people of a room in memory and carries no sound; `LiveKitProvider` talks to a LiveKit server, on this computer the open source one from `compose.dev.yml` (profile `live`) | lawyer's texts, a place for the LiveKit server, the grace time (MO-13) |
| /support slip | `SupportReceiver` (`apps/web/src/lib/support.ts`) | `FakeSupportReceiver`: checks amount + file type/size, stores nothing | foundation account + who checks the slips (MO-8-3) |
| LINE rich menus | outbox `richmenu.member` / `richmenu.sangha` → `Notifier.linkRichMenu` | `FakeNotifier` (in memory); `pnpm richmenu:deploy` only logs the plan without NOTIFIER=line + token | owner deploys (MO-8-1) |
| Slip reader (existing) | `SlipVerifier` | `FakeSlipVerifier` (refuses in production since step 2) | provider not chosen (P11-4) |

### Known gaps (Matchima.org)

<!-- GAPS -->
- **Every fake refuses to run when `NODE_ENV=production`** (`assertNotProduction` in `packages/shared/src/fakes.ts`). The LINE fake notifier, fake auth and memory storage are rejected by the api env check in production. A production deploy therefore cannot read slips, load texts, answer AI questions, search, accept /support slips or send LINE messages until real providers are chosen.
  **Exception, `SITE_MODE=preview` only (MO-9-2):** the read-only sample-content fakes (corpus, ask, search; `assertContentFakeAllowed`) and the in-memory fake notifier may run in production, because preview refuses every write, has no sign-in (`AUTH_PROVIDER=disabled`), no storage (`STORAGE_DRIVER=none`) and no jobs, and every page carries the "ฉบับทดลองแสดงผล" banner. Fake auth, the fake slip reader, the fake support receiver and memory storage stay refused in production in every mode.
- Preview is not launch: nobody can sign in, give, attach a slip or ask for their data on matchima.org until LINE, storage (MO-9-3) and the slip reader (P11-4) are set and `SITE_MODE=live`.
- Terra deploy files (deploy.yml, production compose, env key names, nginx vhost) are in `platform/` here since 2026-12-18 (owner; before: the burapha umbrella, MO-9-1). First deploy done 2026-12-13 (preview); a deploy is the tip of `main` here + `core:deploy project=matchima` from the umbrella (no pin any more).
- TH Sarabun New font file is not in the repo; reading rooms fall back to Sarabun (MO-0-6).
- Notion PRD page not updated for Matchima.org (MO-0-1).
- Contact form hidden until there is a contact address and mail service (MO-1-3).
- **matchima.org still shows the sample corpus (`[เรื่องตัวอย่าง ๑.๑]`, sample banner)** — checked 2026-12-17 from the repo, not a fault in the connector: (1) the live build is `cf73ecd` (first deploy, 2026-12-13), which is older than the connector (`71c38e8`, merged in PR #7 → `73d092e`), so `apps/web/src/lib/corpus/arnon.ts` is not in the running image; (2) `makeConnector` (`apps/web/src/lib/corpus/select.ts`) uses arnon.online only when `CORPUS_PROVIDER=arnon` and `KNOWLEDGE_API_URL` is set, and Terra's `web.env` has neither key (read-only key-name check, 2026-12-17), so even a new image would fall back to `FakeCorpusConnector`. To show the royal edition the owner must (a) order the deploy of `73d092e` or later and (b) add both keys to Terra's `web.env`; the newest work order says *not* to change `CORPUS_PROVIDER` on production, so this waits for the owner. The connector reads the arnon.online API live and imports nothing; importing scripture into this repo still waits for "อนุมัติคำสั่งตรวจคัมภีร์" (MO-4-1).
- Reading-room rail (checked 2026-12-24): the panels for search (this page / the whole Tipitaka), dictionary, marks, AI, reference and type are built; the dictionary and marks panels say that they have no data yet. Still hidden: listen, the layer badge, the search scope "เล่มนี้", highlight and note (MO-4-4).
- Learning pages are templates: all course text is blank until the course author sends it; the safety page's symptom list waits for a qualified reviewer (MO-5-2).
- Ask AI quota is a per-device cookie (no IP, nothing stored about the question); it can be cleared by the user. A real provider needs a server-side limit (MO-6-3).
- AI history, reporting an answer and the admin AI review queue have no data: questions are not stored (MO-6-4).
- `/admin/members` only shows requests; preparing the export file and deleting an account are not built (owner orders real deletion, MO-2-1 / MO-7-2). Legal due dates are blank until the lawyer answers.
- `/admin/courses` and `/admin/texts` are read-only: course text lives in `apps/web/src/lib/learning.ts` until a CMS is chosen (MO-7-1).
- `/support` is off and its slip goes nowhere: the fake receiver keeps nothing, so turning `SUPPORT_ENABLED=true` in production fails on purpose until a real receiver (foundation review queue) is built (MO-8-3).
- Rich menus are built but not on LINE; the member menu tiles "อ่านต่อ" / "เรียนต่อ" open the sections because bookmarks and progress are not stored (MO-8-2).
- ลานสนทนา is built and switched off. Before it can open: the lawyer's six texts, the file store and its limits, the video domains, the hours before the reading room, and the first moderators (`docs/DEPLOY.md` §7, MO-11).
- ห้องสนทนาสด is built and switched off. Before it can open: the lawyer's three texts, a LiveKit server with its name and ports, `LIVE_HOST_GRACE_SECONDS`, the first hosts, and the tests by hand on real phones and in the LINE app (`docs/DEPLOY.md` §8, `docs/LIVE_MANUAL_TEST.md`, MO-13). A scheduled room can be changed but not cancelled (MO-13-7), and how many people one server carries has not been measured (MO-13-19).
- Legal pages are structure only, `[รอทนาย]` (MO-1-8).
- Delete requests from `/me/account` are queued only; nobody processes them yet (no admin screen until step 7) and the older `/privacy` self-service anonymise still exists (MO-2-1 ⚑).
- Consent text and version are placeholders (`v0-draft-2026-12`) until the lawyer's text (MO-2-2).

---

# Status — Matchima MVP build (giving)

Branch `build/mvp`, one commit per phase (`git log --oneline`). Nothing pushed or merged. Built autonomously from
`docs/BUILD_MVP.md`; every assumption is in [`DECISIONS_PENDING.md`](DECISIONS_PENDING.md) (⚑ = needs the PO).
No hard stop was hit (no `docs/BLOCKED.md`).

## Phases

| Phase | What is done | Commit |
|---|---|---|
| 0 Monorepo | pnpm + Turborepo; `apps/web`, `apps/api`, `packages/shared`; Tailwind generated 1:1 from `tokens.json`; CI (format, lint, typecheck, test, build, audit); docker-compose (Postgres 16, SeaweedFS S3); api Dockerfile | `18ad8dd` |
| 1 Data model | Prisma schema (16 + supporting entities), money in satang, append-only triggers (UPDATE/DELETE/TRUNCATE) on Donation, Proof, AuditLog, VerificationDecision; C2/C6 DB checks; seed; `docs/ERD.md` | `4eada98` |
| 2 Domain rules | Need state machine (every allowed/forbidden transition tested), permissions, funding totals, proof deadline + reminders, 2P rule, slip checks, PromptPay payload | `ccb36e4` |
| 3 Auth & roles | LIFF ID token → own JWT + rotating refresh; dev login; Verifier email + password + TOTP; role guards; sangha onboarding (invite / approval + identity, 2P for abbots) | `dfbcffe` |
| 4 API | REST `/v1`: public needs/temples/stats, give (QR + slip upload), sangha Need lifecycle, proof, admin queues, receiver change (2P), audit CSV, reports; storage with type sniffing + EXIF strip | `43f8664` |
| 5 Donor web | Home, Needs (filters), Need detail, Give (QR + slip), Temple, Temples, About, My giving, Report; BFF session with CSRF; OG images; responsive 1440 / 390 | `c47fdda` |
| 6 LIFF | L0 role, L1 merit, M0 verify, monk request, M2 my requests, T0 register, T1 temple home, T2 new Need, T3 endorse, T4 proof, T5 members; two rich menus (build + deploy scripts) | `3108956` |
| 7 Admin | `/admin` A1 queue (+ proofs), A2 identity (+ receivers), A3 slips, A4 overdue, A5 audit, reports | `333ec65` |
| 8 Notifications | LINE push via transactional outbox (retry/backoff, DEAD after 8), all lifecycle messages in Thai, per-user rich menu linking, ops endpoint | `c0044c7` |
| 9 Slips & money | Wrong-receiver slips can only be rejected; concurrency-safe recording; OVER_TARGET handling; C7 tax label tests; reminder catch-up window | `d2515c0` |
| 10 Hardening | CSP + headers, `/health/ready`, `/healthz`, PDPA export + anonymise, KPI views + `/admin/stats`, Swagger off in prod, `pnpm audit` 0 high / 0 critical, `docs/SECURITY.md` | `1fa29c2` |
| 11 Handover | `README.md`, `docs/DEPLOY.md`, this file; fresh-clone check (found and fixed: Prisma client not generated before seed; empty `API_DOCS_ENABLED=` rejected) | this commit |

## Tests (last run 2026-11-28, all on this machine)

| Suite | Count | Result |
|---|---|---|
| api — Jest unit + integration (real Postgres, `--runInBand`) | 242 | pass |
| shared — Vitest | 34 | pass |
| web — Vitest (components, C7 tax label) | 13 | pass |
| web — Playwright e2e + screenshots + axe a11y (`pnpm e2e`, needs `pnpm dev`) | 56 | pass (53 in the full run; 3 that hit an api restart I caused mid-run passed on re-run) |
| `pnpm format:check`, lint, typecheck (turbo) | — | pass |
| `pnpm audit --audit-level high` | — | pass (2 moderate, build tooling only) |

Fresh clone → README steps → `pnpm db:seed` → api + web serve seed data: **verified** on a new empty database.

Note: the dev machine ran at load average 40–60 from other apps; some Playwright tests are slow there (timeouts are
generous). CI has not run yet on GitHub (nothing pushed).

## Screenshots

Matchima.org build: every page in `apps/web/e2e/site-routes.ts` is captured at 1440, 820 and 390 by
`e2e/site-shell.spec.ts`, and the admin pages at 1440 by `e2e/admin-screens.spec.ts`, into `docs/screenshots/`.
`support-*` and `support-done-*` (1440 / 820 / 390) were taken once with `SUPPORT_ENABLED=true` on the local dev
server (the flag is off everywhere else).
`board-*` (1440 / 1024 / 390) come from `e2e-board/screens.spec.ts` with `BOARD_ENABLED=true` on the local dev server,
`live-*` (same widths) from `e2e-live/screens.spec.ts` with `LIVE_ENABLED=true` too.

### Earlier giving MVP

`docs/screenshots/` (generated by `pnpm screenshots`, 38 files):

- Donor web, 1440 + 390 px: `home`, `needs`, `need`, `need-closed`, `give`, `temple`, `temples`, `about`, `my-giving`
- LIFF, 390 px: `liff-L0-role`, `liff-L1-merit`, `liff-M0-verify`, `liff-monk-request`, `liff-M2-requests`,
  `liff-T0-register`, `liff-T1-temple`, `liff-T2-new-need`, `liff-T3-endorse`, `liff-T4-proof`, `liff-T5-members`
- Admin, 1440 px: `admin-A1-queue`, `admin-A1-proofs`, `admin-A2-identity`, `admin-A2-receivers`, `admin-A3-slips`,
  `admin-A4-overdue`, `admin-A5-audit`, `admin-reports`, `admin-stats`

## Known gaps

- **Slip reader provider not chosen** (CLAUDE.md §6). Only `FakeSlipVerifier` exists; production must not take donations until a real one is wired behind `SlipVerifier`.
- Retention / deletion of identity and medical documents not implemented (waiting for legal period; P1-8, P10-1).
- `pnpm db:reset` was never run by the agent (Prisma blocks AI-initiated resets); the equivalent non-destructive path was verified (P1-5).
- An abbot of a temple already registered by its steward has no onboarding path yet (P6-1).
- `/terms` and `/privacy` text are placeholders; monk/abbot message copy needs the monk advisor (P8-7).
- CSP still allows inline scripts; rate limiting and jobs are single-instance (SECURITY.md open items).
- `/admin/stats` and some empty/error states have no hi-fi screen (built from design-system parts).
- Prisma 6 → 7 not done (deprecation warning about `package.json#prisma`).
- Coming-soon tiles (marketplace, alms, shop, recurring) are static and disabled, as required.

## Needs real credentials (nothing was created)

| What | For | Where it goes |
|---|---|---|
| LINE Login channel + LIFF app | real login, LIFF | `LINE_LOGIN_CHANNEL_ID`, `NEXT_PUBLIC_LIFF_ID`, `LIFF_URL` |
| LINE Messaging API channel (OA) | push messages, rich menus | `LINE_CHANNEL_ACCESS_TOKEN`, `RICHMENU_*`, `NEXT_PUBLIC_LINE_OA_URL` |
| Neon project (Singapore) | database | `DATABASE_URL` |
| Cloudflare R2 (2 buckets + token) | files | `S3_*` |
| Railway (Singapore), Vercel | hosting | see `docs/DEPLOY.md` |
| Slip verification provider | reading slips | new `SlipVerifier` implementation (PO decision) |
| Domain | public URLs | `WEB_ORIGIN`, `NEXT_PUBLIC_SITE_URL`, `API_URL` |

Step-by-step setup: [`docs/DEPLOY.md`](DEPLOY.md).
