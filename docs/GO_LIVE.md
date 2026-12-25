# สิ่งที่ยังขาดก่อนเปิดจริง

ไฟล์นี้เขียนโดย `node scripts/go-live-check.mjs` จากโค้ด ห้ามแก้ด้วยมือ เทสต์จะล้มเมื่อไฟล์ไม่ตรงกับโค้ด
(ผู้รับผิดชอบและที่ที่ข้อความขึ้น อยู่ในตารางของ `scripts/go-live-lib.mjs`)

ช่องว่างที่เหลือ 81 จุด · ส่วนที่ซ่อน 8 ส่วน · ตัวจำลอง 9 ตัว

ถ้อยคำของลานสนทนาและห้องสนทนาสดขึ้นเว็บเมื่อเปิดสวิตช์เท่านั้น ช่องว่างของสองส่วนนี้จึงไม่ขวางการเปิดส่วนอื่น

## 1. เจ้าของ

### ช่องว่างในข้อความที่ขึ้นเว็บ

| ช่องว่าง | ขึ้นที่ | แก้ที่ |
| --- | --- | --- |
| `[วันที่]` | /changelog | `apps/web/src/i18n/th-site.ts` · `PLACEHOLDER.date` |
| `[หัวข้อการเปลี่ยนแปลง]` `[รายละเอียด · บันทึกจริงของ Matchima.org เริ่มนับเมื่อเปิดเว็บ]` | /changelog | `apps/web/src/i18n/th-site.ts` · `site.changelog.*` |
| `[วันที่ deploy]` | /privacy /terms | `apps/web/src/i18n/th-site.ts` · `site.legal.updated` |
| `[ระยะเวลา]` `[จำนวน]` | /welcome /me/account | `apps/web/src/i18n/th-account.ts` · `account.notify.*` |
| `[ตามนโยบาย D5]` | /giving/transparency | `apps/web/src/i18n/th.ts` · `th.about.fee` |
| `[ชื่อทีม]` `[วันที่]` | /admin/board | `apps/web/src/i18n/th-board.ts` · `board.admin.lead` |

### ส่วนที่ซ่อนไว้ (`apps/web/src/lib/visibility.ts`)

| ส่วน | รออะไร | ชื่อในโค้ด |
| --- | --- | --- |
| ความก้าวหน้า แบบฝึก และวาทะปริยัติ | ระบบเก็บข้อมูลยังไม่สร้าง และเนื้อหาบทเรียน | `learn.member` |
| บันทึกการภาวนา | ระบบเก็บข้อมูลยังไม่สร้าง | `practice.log` |
| ประวัติถาม AI | ระบบเก็บข้อมูลยังไม่สร้าง | `ask.history` |

### ตัวจำลองที่ต้องมีของจริงแทน

| แทนอะไรอยู่ | ต้องมีอะไรแทน | ถ้าใช้บนเว็บจริง | ชื่อในโค้ด |
| --- | --- | --- | --- |
| เข้าสู่ระบบ | LINE Login (`AUTH_PROVIDER=line` มีโค้ดแล้ว) ต้องมี channel และ LIFF | ไม่ยอมเริ่มระบบ | `FakeAuthProvider` |
| ส่งข้อความ LINE | LINE Messaging API (`NOTIFIER=line` มีโค้ดแล้ว) ต้องมี channel ของ OA | ไม่ยอมเริ่มระบบ (ยกเว้น SITE_MODE=preview) | `FakeNotifier` |
| ที่เก็บไฟล์ | ที่เก็บแบบ S3 (`STORAGE_DRIVER=s3` มีโค้ดแล้ว) ต้องเลือกผู้ให้บริการ (MO-9-3) | ไม่ยอมเริ่มระบบ | `MemoryStorageDriver` |
| อ่านสลิป | ยังไม่มีโค้ดของจริง ต้องเลือกผู้ให้บริการก่อน (P11-4) | ระบบเริ่มได้ แต่ปฏิเสธเมื่อถูกเรียกใช้ | `FakeSlipVerifier` |
| ระบบเสียงของห้องสนทนาสด | LiveKit (`LIVE_AUDIO_PROVIDER=livekit` มีโค้ดแล้ว) ต้องมีเครื่องแม่ข่าย (docs/DEPLOY.md §8) | ไม่ยอมเริ่มระบบเมื่อเปิดสวิตช์ | `FakeAudioProvider` |
| คลังพระไตรปิฎก | arnon.online (`CORPUS_PROVIDER=arnon` มีโค้ดแล้ว) | ระบบเริ่มได้ แต่ปฏิเสธเมื่อถูกเรียกใช้ (ยกเว้น SITE_MODE=preview) | `FakeCorpusConnector` |
| ค้นหา | ตามคลังพระไตรปิฎก ไม่มีค่าตั้งแยก | ระบบเริ่มได้ แต่ปฏิเสธเมื่อถูกเรียกใช้ (ยกเว้น SITE_MODE=preview) | `FakeSearchProvider` |
| ถาม AI | ยังไม่มีโค้ดของจริง ต้องเลือกผู้ให้บริการและงบก่อน (MO-6-1) | ระบบเริ่มได้ แต่ปฏิเสธเมื่อถูกเรียกใช้ (ยกเว้น SITE_MODE=preview) | `FakeAskProvider` |

## 2. ทนาย

### ช่องว่างในข้อความที่ขึ้นเว็บ

| ช่องว่าง | ขึ้นที่ | แก้ที่ |
| --- | --- | --- |
| `[รอทนาย]` | ค่ากลาง ยังไม่มีหน้าใดใช้ | `apps/web/src/i18n/th-site.ts` · `PLACEHOLDER.lawyer` |
| `[รอทนาย]` `[อีเมลติดต่อ]` | /privacy | `apps/web/src/i18n/th-site.ts` · `site.legal.privacySections.*` |
| `[รอทนาย]` `[ชื่อมูลนิธิ]` `[อีเมลติดต่อ]` | /terms | `apps/web/src/i18n/th-site.ts` · `site.legal.termsSections.*` |
| `[ถ้อยคำรอทนาย]` `[ชื่อมูลนิธิ]` `[เกณฑ์อายุรอทนาย]` | /signup | `apps/web/src/i18n/th-account.ts` · `account.signup.consents.*` |
| `[ชื่อมูลนิธิ]` `[อีเมลติดต่อ]` `[ถ้อยคำสิทธิ์เจ้าของข้อมูลรอทนาย]` `[ระยะเวลารอทนาย]` | /me/account | `apps/web/src/i18n/th-account.ts` · `account.acc.*` |
| `[วันที่ตามกฎหมาย รอทนาย]` | /admin/members | `apps/web/src/i18n/th-admin-learn.ts` · `adminLearn.members.due` |
| `[ถ้อยคำรอทนาย]` | /giving/needs/[id]/give | `apps/web/src/i18n/th.ts` · `th.give.eDonationNote` |
| `[ถ้อยคำรอทนาย]` | /me/giving | `apps/web/src/i18n/th.ts` · `th.mine.footnote` |
| `[เงื่อนไขและสิทธิลดหย่อนภาษีรอทนายและกรมสรรพากรยืนยัน]` | /support | `apps/web/src/i18n/th-support.ts` · `supportCopy.receiptTerms` |
| `[เกณฑ์ฉบับเต็ม รอทนาย]` | /admin/board | `apps/web/src/i18n/th-board.ts` · `board.admin.checklist` |
| `[กติกาฉบับเต็ม · รอทนายตรวจ]` `[ถ้อยคำยินยอมฉบับเต็ม · รอทนายตรวจ]` `[ถ้อยคำยินยอมรับข้อความทาง LINE · รอทนายตรวจ]` `[ถ้อยคำเรื่องการใช้ข้อมูลผู้แจ้ง · รอทนายตรวจ]` `[ช่องทางขอให้ทบทวน รอทนายตรวจ]` `[ระยะเวลาเก็บข้อมูลหลังลบ · รอทนายตรวจ]` | ลานสนทนา | `packages/shared/src/board.ts` · `BOARD_TEXTS.*` |
| `[กติกาฉบับเต็ม · รอทนายตรวจ]` `[ถ้อยคำยินยอมเรื่องเสียง · รอทนายตรวจ]` `[ถ้อยคำยินยอมรับข้อความทาง LINE · รอทนายตรวจ]` | ห้องสนทนาสด | `packages/shared/src/live.ts` · `LIVE_TEXTS.*` |

เมื่อใส่ถ้อยคำแล้ว ให้เปลี่ยนรุ่นของถ้อยคำที่ยังเป็นร่างด้วย: `BOARD_CONSENT_VERSION` (`packages/shared/src/board.ts`) · `LIVE_CONSENT_VERSION` (`packages/shared/src/live.ts`) · `CONSENT_VERSION` (`packages/shared/src/schemas/account.ts`)

สวิตช์ที่รอทนาย: `SITE_MODE=live` `BOARD_ENABLED=true` `LIVE_ENABLED=true` `SUPPORT_ENABLED=true`

## 3. มูลนิธิ

### ช่องว่างในข้อความที่ขึ้นเว็บ

| ช่องว่าง | ขึ้นที่ | แก้ที่ |
| --- | --- | --- |
| `[ชื่อมูลนิธิ]` | ท้ายเว็บทุกหน้า | `apps/web/src/i18n/th-site.ts` · `PLACEHOLDER.foundation` |
| `[อีเมลติดต่อ]` | ท้ายเว็บทุกหน้า /about /contact | `apps/web/src/i18n/th-site.ts` · `PLACEHOLDER.email` |
| `[อีเมลติดต่อ]` | /privacy /terms | `apps/web/src/i18n/th-site.ts` · `site.legal.contact` |
| `[คำอธิบายการใช้เงินรอมูลนิธิ]` | /support | `apps/web/src/i18n/th-support.ts` · `supportCopy.lead` |
| `[QR ของมูลนิธิ]` | /support | `apps/web/src/i18n/th-support.ts` · `supportCopy.qr` |
| `[ระยะเวลา]` | /support | `apps/web/src/i18n/th-support.ts` · `supportCopy.done.body` |
| `[ชื่อมูลนิธิ]` `[ธนาคาร]` `[เลขที่บัญชี]` | /support | `apps/web/src/lib/support-account.ts` · `FOUNDATION_ACCOUNT.*` |
| `[ชื่อมูลนิธิ]` | /pativedha/live | `apps/web/src/i18n/th-live.ts` · `live.how.body` |
| `[ชื่อมูลนิธิ]` | /admin/live | `apps/web/src/i18n/th-live.ts` · `live.admin.form.note` |
| `[ชื่อมูลนิธิ]` | /admin/live | `apps/web/src/i18n/th-live.ts` · `live.admin.hosts.note` |

### ตัวจำลองที่ต้องมีของจริงแทน

| แทนอะไรอยู่ | ต้องมีอะไรแทน | ถ้าใช้บนเว็บจริง | ชื่อในโค้ด |
| --- | --- | --- | --- |
| รับสลิปของ /support | ยังไม่มีโค้ดของจริง ต้องมีบัญชีและผู้ตรวจของมูลนิธิ (MO-8-3) | ระบบเริ่มได้ แต่ปฏิเสธเมื่อถูกเรียกใช้ | `FakeSupportReceiver` |

สวิตช์ที่รอมูลนิธิ: `BOARD_ENABLED=true` `LIVE_ENABLED=true` `SUPPORT_ENABLED=true`

## 4. ผู้จัดทำเนื้อหา

### ช่องว่างในข้อความที่ขึ้นเว็บ

| ช่องว่าง | ขึ้นที่ | แก้ที่ |
| --- | --- | --- |
| `[ช่องว่าง]` | /about | `apps/web/src/i18n/th-site.ts` · `site.about.reviewBlank` |
| `[เนื้อหารอผู้จัดทำหลักสูตร]` | หน้าปริยัติ ปฏิบัติ ปฏิเวธ | `apps/web/src/i18n/th-learn.ts` · `learn.blank` |
| `[ตัวบทที่อ้าง · เล่ม · ข้อ · ฉบับ]` | หน้าปริยัติ ปฏิบัติ | `apps/web/src/i18n/th-learn.ts` · `learn.cite` |
| `[คำถามที่ …]` `[ถ้อยคำรอผู้เชี่ยวชาญตรวจ]` `[ข้อควรระวังที่ …]` `[รอข้อมูล]` `[นาที]` | หน้าปฏิบัติ | `apps/web/src/i18n/th-learn.ts` · `learn.patipatti.*` |
| `[ถ้อยคำรอผู้เชี่ยวชาญตรวจ]` `[รายการรอผู้เชี่ยวชาญตรวจ]` | /patipatti/safety (ผู้เชี่ยวชาญตรวจ) | `apps/web/src/i18n/th-learn.ts` · `learn.safety.*` |
| `[หัวข้อ ๑]` `[หัวข้อ ๒]` `[หัวข้อ ๓]` `[หัวข้อ ๔]` | /pativedha | `apps/web/src/i18n/th-learn.ts` · `learn.pativedha.*` |
| `[ชื่อบทที่ …]` `[ชื่อวิชา …]` `[กลุ่มผู้เรียน]` `[ชื่อวิธีที่ …]` `[ชื่อคอร์ส]` | หน้าปริยัติ ปฏิบัติ | `apps/web/src/lib/learning.ts` · `*` |
| `[หัวข้อขั้นที่ …]` | หน้าปฏิบัติ | `apps/web/src/components/learn/learn-page.tsx` · `*` |
| `[หัวข้อ]` | /patipatti/course/[id] | `apps/web/src/app/patipatti/course/[id]/page.tsx` · `*` |
| `[ความหมายจากพจนานุกรม]` `[ชื่อพจนานุกรม]` `[ผู้จัดทำ]` `[ปี]` | /knowledge/dict | `apps/web/src/i18n/th-knowledge.ts` · `knowledge.dict.*` |
| `[จำนวน]` `[วันที่]` `[รอข้อมูลการแก้ไขจากผู้ดูแลคลัง]` | /knowledge/sources | `apps/web/src/i18n/th-knowledge.ts` · `knowledge.sources.*` |

### ส่วนที่ซ่อนไว้ (`apps/web/src/lib/visibility.ts`)

| ส่วน | รออะไร | ชื่อในโค้ด |
| --- | --- | --- |
| หอไตร · มหายาน | ฉบับที่ตรวจสิทธิ์แล้ว | `knowledge.mahayana` |
| หอไตร · วัชรยาน | ฉบับที่ตรวจสิทธิ์แล้ว | `knowledge.vajrayana` |
| หน้าแรกภาษาอังกฤษ | คำแปลที่ตรวจแล้ว | `lang.en` |
| หน้าแรกภาษาจีน | คำแปลที่ตรวจแล้ว | `lang.zh` |
| ข้อความจากพระไตรปิฎกในหน้าแรก | ข้อความที่เลือกและตรวจสิทธิ์แล้ว | `home.scriptureQuote` |

## 5. ค่า env ที่แต่ละสวิตช์ต้องมี

เฉพาะชื่อ ความหมายและช่วงของแต่ละค่าอยู่ใน `docs/DEPLOY.md` สวิตช์ของลานสนทนาและห้องสนทนาสดต้องตั้งเหมือนกันทั้ง api และ web

| สวิตช์ | เปิดอะไร | ค่าของ api | ค่าของ web | รอใครบ้าง |
| --- | --- | --- | --- | --- |
| `SITE_MODE=live` | ทั้งเว็บ: บัญชี ร่วมบุญ หลังบ้าน | `DATABASE_URL` `JWT_SECRET` `ADMIN_JWT_SECRET` `WEB_ORIGIN` `AUTH_PROVIDER` `LINE_LOGIN_CHANNEL_ID` `NOTIFIER` `LINE_CHANNEL_ACCESS_TOKEN` `LIFF_URL` `RICHMENU_MEMBER_ID` `RICHMENU_SANGHA_ID` `STORAGE_DRIVER` `S3_ENDPOINT` `S3_ACCESS_KEY_ID` `S3_SECRET_ACCESS_KEY` `S3_PUBLIC_BASE_URL` `JOBS_ENABLED` | `API_URL` `NEXT_PUBLIC_SITE_URL` `NEXT_PUBLIC_AUTH_MODE` `NEXT_PUBLIC_LIFF_ID` `NEXT_PUBLIC_LINE_OA_URL` `CORPUS_PROVIDER` `KNOWLEDGE_API_URL` | เจ้าของ · ทนาย |
| `BOARD_ENABLED=true` | ลานสนทนา | `BOARD_IMAGE_MAX_COUNT` `BOARD_IMAGE_MAX_MB` `BOARD_AUDIO_MAX_MINUTES` `BOARD_AUDIO_MAX_MB` `BOARD_VIDEO_HOSTS` `BOARD_READER_DELAY_HOURS` | ไม่มี | เจ้าของ · ทนาย · มูลนิธิ |
| `LIVE_ENABLED=true` | ห้องสนทนาสด | `LIVE_AUDIO_PROVIDER` `LIVEKIT_URL` `LIVEKIT_API_KEY` `LIVEKIT_API_SECRET` `LIVE_HOST_GRACE_SECONDS` `LIVE_ROOM_MAX_LISTENERS` `JOBS_ENABLED` | `LIVEKIT_URL` | เจ้าของ · ทนาย · มูลนิธิ |
| `SUPPORT_ENABLED=true` | สนับสนุน Matchima.org (web เท่านั้น) | ไม่มี | ไม่มี | มูลนิธิ · ทนาย · เจ้าของ |

ค่าของ `BOARD_ENABLED` ที่เว้นว่างไว้จะซ่อนส่วนนั้น (รูป เสียง ลิงก์วิดีโอ) ไม่ทำให้ระบบไม่เริ่ม ค่าของ `LIVE_ENABLED` ต้องครบทุกค่า

## ตรวจไฟล์ env ก่อนเริ่มระบบ

```
node scripts/go-live-check.mjs --api <ไฟล์ env ของ api> --web <ไฟล์ env ของ web>
```

บอกว่าถ้าเริ่มด้วยค่าชุดนี้จะติดข้อใด ด้วยฟังก์ชันชุดเดียวกับที่แอปใช้ตอนเริ่ม แสดงเฉพาะชื่อค่า ไม่แสดงค่า ไม่ต่อเครือข่าย และไม่เริ่มแอป
