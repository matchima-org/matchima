# platform/: การ deploy matchima.org บน Terra

> **ย้ายมาจาก burapha umbrella 18 ธ.ค. 2569** (owner สั่งใน session b9: ย้ายทุกอย่างของ matchima มาไว้ที่ repo นี้ ยกเว้นรายการกลางของ Terra) · ไฟล์นี้คือ `docs/matchima/README.md` เดิมของ umbrella · `deploy.yml`, `compose.yml`, `env.schema`, `nginx/`, `pg-backup.sh` เดิมอยู่ที่ `infra/projects/matchima/` · core v2 และรายการกลางของ Terra (`infra/host/terra/ports.yml`, `infra/ops/deploy-user.rb`, `infra/ops/vhost-install.rb`) ยังอยู่ใน umbrella · umbrella หาไฟล์นี้ผ่าน `infra/projects/external.yml` (clone ที่ `~/Repositories/Matchima`, `CORE_HOME_MATCHIMA` ใช้แทนได้)

| | |
|---|---|
| URL | https://matchima.org (ยังไม่ได้ชี้ DNS) |
| source | repo นี้ `github.com/matchima-org/matchima` (deploy จาก tip ของ `main` เท่านั้น) · ไม่เป็น submodule ของ burapha แล้วตั้งแต่ 18 ธ.ค. 2569 |
| services (Terra) | `matchima-web` 2260 · `matchima-api` 2261 · network `matchima_net` · DB `matchima` บน akashic-postgres (Luna) |
| config | `platform/` ของ repo นี้ (`deploy.yml` · `compose.yml` · `env.schema` · `nginx/matchima.org.conf` · `pg-backup.sh`) · core อ่าน `deploy.yml` จาก working tree ของ clone |
| deploy | ใน burapha umbrella: `cd infra && bundle exec cap production core:deploy project=matchima [services=api\|web] [migrate=1]` (ผู้ใช้ `burapha` แบบ burapha.store) |
| ci-local | ขั้นตอนเทสต์อยู่ที่ `scripts/ci-local.sh` ของ repo นี้ · umbrella `scripts/ci-local.sh matchima` เรียกสคริปต์นี้ + banned words แล้วเขียน proof ที่ `~/.ci-local/matchima/<sha>.json` (core อ่านก่อน deploy) |

## การตัดสินใจของ owner

| วันที่ | เรื่อง | ผล |
|---|---|---|
| 13 ธ.ค. 2569 | ที่ตั้ง | "ใช้ server เดียวกับ burapha.org" → Terra · deploy ด้วย core v2 ของ repo นี้ (แทน Vercel / Railway / Neon ใน `CLAUDE.md` §6 ของ matchima ซึ่ง project ที่สร้างไว้ 12 ธ.ค. 2569 เก็บไว้ ไม่ใช้) |
| 13 ธ.ค. 2569 | เปิดแบบไหน | **preview ปิดการเขียน** (`SITE_MODE=preview`): หน้าอ่านใช้ข้อมูลตัวอย่าง · ไม่มีเข้าสู่ระบบ ร่วมบุญ แนบสลิป หรือ LINE · noindex · ตัวจำลองที่เป็นเนื้อหาอ่านอย่างเดียวทำงานได้ ตัวจำลองอื่นยังปฏิเสธใน production |
| 13 ธ.ค. 2569 | merge | PR ของ matchima: Claude push branch และเปิด PR · owner merge |
| 13 ธ.ค. 2569 | Platform Standard v1 | ทาง (ก): ข้อที่เป็นโครง pnpm workspace, `docs/`, `.github/workflows` และ `scripts/pg-init.sql` อยู่ใน allowlist ถึง 2027-03-31 (11 ข้อ) · **18 ธ.ค. 2569:** check-structure ของ umbrella ไม่ตรวจ matchima แล้ว (ย้ายออก) allowlist 11 ข้อถูกลบ |
| 18 ธ.ค. 2569 | ที่อยู่ของ matchima | ย้ายทุกอย่างจาก burapha umbrella มาที่ repo นี้ ยกเว้นรายการกลางของ Terra (ports.yml, deploy-user, vhost-install) |
| 13 ธ.ค. 2569 | สายด่วน 1323 / 1669 | ถือว่าคำสั่งงานของ matchima คือการอนุมัติของ owner สำหรับ matchima.org เท่านั้น (`rules.md` §4 ข้อ 4) · owner ยังไม่ได้ปฏิเสธ |

## ⚑ รอ owner ตัดสิน

1. **ที่เก็บไฟล์** (สลิป หลักฐาน เอกสารตัวตน) เมื่อเปิดโหมดจริง: MinIO บน Luna แบบ rachan หรือ R2 ตามแผนเดิม · preview ไม่เก็บไฟล์

## ติดตั้งครั้งแรก (live window 00:00–07:00 · owner สั่งและมีคนเฝ้า · ถือ Terra lock)

ทำตามลำดับ · ทุกขั้นมีทางย้อน · ห้ามพิมพ์ค่า env (CLAUDE.md §1)

| # | ที่ | อะไร | ย้อน |
|---|---|---|---|
| 0 | GitHub | PR ของ matchima merge แล้ว · PR นี้ (pin `artemis/matchima` ไปที่ main ใหม่) merge แล้ว · `scripts/ci-local.sh umbrella matchima` PASS | – |
| 1 | Luna | `CREATE ROLE matchima LOGIN PASSWORD …` + `CREATE DATABASE matchima OWNER matchima` บน akashic-postgres (รหัสสร้างบนเครื่อง ส่งเข้า env file ด้วย pipe ไม่ผ่าน argv) | `DROP DATABASE matchima; DROP ROLE matchima` (ยังว่าง) |
| 2 | Terra | `/srv/matchima/{env,backups}` 0750 ของ `burapha` · `env/api.env` และ `env/web.env` 0600 ตาม `env.schema` · `sudo install -m 0755 platform/pg-backup.sh /usr/local/bin/matchima-pg-backup.sh` (จาก release ที่ deploy แล้ว) | ลบ `/srv/matchima` และสคริปต์ (ยังไม่มีข้อมูล) |
| 3 | Terra | `cap production core:deploy project=matchima migrate=1` · gate บนเครื่อง `/health` ของทั้งสอง service | `core:rollback` ไม่มี release ก่อนหน้า → `docker compose -p matchima down` |
| 4 | Cloudflare | `matchima.org` และ `www` → A `206.189.84.124` proxied (แบบ burapha.org) | ลบ record |
| 5 | Terra | certbot (nginx authenticator) ออกใบรับรอง `matchima.org` (+ `www` เมื่อมี record: `certbot certonly --nginx --expand --cert-name matchima.org -d matchima.org -d www.matchima.org`) | `certbot delete --cert-name matchima.org` |
| 6 | Terra | `PROD_LOCK_LABEL=… cap production vhost:create name=matchima.org.conf project=matchima file=platform/nginx/matchima.org.conf` (ไฟล์จาก release ที่ live) (deadman 15 นาที + `nginx -t`) → gate ขั้น 7 → `vhost:disarm name=matchima.org.conf` | `vhost:revert` (ลบไฟล์ที่สร้าง) |
| 7 | workstation | edge gate: `https://matchima.org/` และ `/knowledge` ตอบ 200 · มี `X-Robots-Tag: noindex` · `/login` ปิด | ขั้น 6 → 4 |

## บันทึกติดตั้งจริง (13 ธ.ค. 2569, owner สั่ง "ทำเลยตอนนี้" นอก live window, Terra lock `claude-matchima`)

| # | ผล |
|---|---|
| 0 | ci-local PASS: umbrella `2186452e` · matchima `cf73ecd` (unit api 264 · shared 48 · web 62 · e2e 293/293) |
| 1–2 | Luna role + DB `matchima` · `/srv/matchima` · env 0600 · backup script ติดตั้ง |
| 3 | `core:deploy migrate=1`: ครั้งแรกหยุดที่ backup (ยังไม่มี container ให้ join network — แก้ใน `2186452e`) · ครั้งที่สอง build + backup (`matchima-20261213-102521.dump`) + migration 6 ตัว + switch api/web healthy · edge gate ไม่ผ่านเพราะยังไม่มี DNS/vhost (ตามคาด) · หลังขั้น 7 รันซ้ำ: "nothing changed since the live release" |
| 4 | DNS: `matchima.org` A proxied (owner สร้างในหน้า Cloudflare; token ในเครื่องมีแค่สิทธิ์อ่าน) · **`www` ยังไม่มี record** |
| 5 | ใบรับรอง Let's Encrypt `matchima.org` (ยังไม่รวม `www`) |
| 6 | `vhost:create` → gate ผ่าน → `vhost:disarm` (timer inactive) |
| 7 | `/` `/knowledge` `/pariyatti` `/giving` `/health` 200 · `X-Robots-Tag: noindex, nofollow` · robots `Disallow: /` · `/login` `/admin` `/me` แสดงหน้าปิด (preview-closed) · http → https 301 · burapha.org / bc.co.th ยังตอบปกติ |

ค้าง: record + ใบรับรองของ `www` · ไฟล์ 0 ไบต์ `backups/matchima-20261213-102255.dump.tmp` จากรอบแรก (ไม่ได้ลบ) · roll Cloudflare token (ถูกพิมพ์ในแชต)

## รอบ deploy รวม (ค้าง · รอคำสั่ง owner ใน session matchima · หลัง org-web/app-web ของ exec · Terra MemAvailable ≥ 3072 MiB)

**17 ธ.ค. 2569 (b9, owner สั่งในแชต):** ขั้น 1–3 ทำแล้วสำหรับ web `71c38e8c` (ผู้ใช้ `deploy`): ใส่สอง key แล้ว · deploy 306 วินาที · `/knowledge/tipitaka/vinaya/luang-b1/luang-b1-1` แสดงฉบับหลวงจาก arnon · rollback drill 13 วินาที + deploy กลับ 28 วินาที · ขั้น 4–5 (www) ยังไม่ทำ · `73d092e` (api + migration) ยังไม่ deploy รอคำสั่ง owner

ของที่ merge แล้วแต่ยังไม่ขึ้น: matchima `71c38e8` (พระไตรปิฎกอ่านจาก arnon.online, MO-4-1a) · vhost ตอบ ACME บน :80 (`2193bce66`)

| # | อะไร | ตรวจ |
|---|---|---|
| 1 | ถือ Terra lock (`LABEL=claude-matchima`) · เช็ก MemAvailable ≥ 3072 MiB | – |
| 2 | `/srv/matchima/env/web.env`: เพิ่ม `CORPUS_PROVIDER=arnon` และ `KNOWLEDGE_API_URL=<URL สาธารณะของ knowledge API>` (ไม่ใช่ความลับ) | `env.schema` ครบ |
| 3 | `PROD_LOCK_LABEL=claude-matchima cap production core:deploy project=matchima` (build web เท่านั้น) | `/health` · edge gate |
| 4 | `vhost:install name=matchima.org.conf project=matchima file=platform/nginx/matchima.org.conf` → gate → `vhost:disarm` | `http://www.matchima.org/.well-known/acme-challenge/x` ไม่ 301 |
| 5 | `certbot certonly --webroot -w /var/www/letsencrypt --expand --cert-name matchima.org -d matchima.org -d www.matchima.org` · `nginx -t` · reload | `https://www.matchima.org/` 301 → apex, ใบรับรองมี www |
| 6 | ตรวจ `/knowledge/tipitaka/vinaya/luang-b1/luang-b1-1` ข้อความฉบับหลวง + กล่องที่มา · `/search?q=สติ` · ไม่มีแถบข้อมูลตัวอย่างบนหน้าหอไตร | – |
| 7 | ปล่อย lock · แจ้ง exec | – |

env ที่ต้องมี (ชื่อเท่านั้น): `platform/env.schema`

## ผลตรวจ Platform Standard v1 (13 ธ.ค. 2569, matchima `build/matchima-org`)

`check-container.rb matchima`: PASS 0 ข้อ · `core check`: ok · `check-structure.rb matchima`: 22 ข้อ (`root-missing:compose.dev.yml` · `agents-not-pointing:AGENTS.md` · `top-level:` assets, docker-compose.yml, docs, eslint.config.mjs, package.json, pnpm-lock.yaml, pnpm-workspace.yaml, tsconfig.base.json, turbo.json · `forbidden-workflows:.github/workflows/ci.yml` · `forbidden-compose:docker-compose.yml` · `forbidden-docs:docs` · `forbidden-dump:scripts/pg-init.sql` · `service-missing:` apps/api .dockerignore + README.md, apps/web Dockerfile + .dockerignore + README.md · `dockerfile-target:apps/api:` dev, prod)

กติการวมของทุก project บน Terra: `docs/_platform/rules.md` ใน burapha umbrella
