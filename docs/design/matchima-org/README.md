# Matchima.org — งานออกแบบ (ส่งออกจาก canvas เมื่อ 11 ธ.ค. 2569)

โฟลเดอร์นี้คือสำเนาของงานออกแบบ "Matchima.org — Design" ทั้ง 4 หน้าที่ใช้งาน รวม 174 บอร์ด ใช้คู่กับ `docs/WORK_ORDER_MATCHIMA_ORG.md`

- ไฟล์ `screens/*.dc.html` เป็นมาร์กอัปอ้างอิง ให้สร้างใหม่เป็น React + Tailwind ห้ามวาง HTML ลงไปตรง ๆ (กติกาเดียวกับ `docs/design/README.md`)
- เปิดดูในเบราว์เซอร์ได้โดยตรง บอร์ด iPad (`*Pad`) ดึงบอร์ดเดสก์ท็อปมาแสดง จึงต้องเปิดผ่าน canvas หรือดูบอร์ดเดสก์ท็อปที่ความกว้าง 820px แทน
- `screens/theme/matchima.css` คือสีและตัวอักษรของหน้าเรียนธรรม
- ชื่อบอร์ดขึ้นต้นด้วยเส้นทางของหน้า ถ้าชื่อบอร์ดกับผังเส้นทางในคำสั่งงานไม่ตรงกัน ให้ยึดคำสั่งงานและรายงาน
- บอร์ดร่วมบุญชุดนี้ (`UI-*`) ใหม่กว่า `docs/design/screens/` เดิม: หัวเว็บ ท้ายเว็บ เมนูข้างหลังบ้าน และ Rich Menu เปลี่ยนแล้ว ถ้าสองชุดขัดกันให้ยึดชุดนี้
- ช่องในวงเล็บเหลี่ยม เช่น [ชื่อมูลนิธิ] คือช่องว่างที่รอเจ้าของ มูลนิธิ หรือทนาย ห้ามเติมเอง

## ① เริ่มที่นี่ · ข้อสรุปและอัตลักษณ์

| ไฟล์ | หน้า | กว้าง |
|---|---|---|
| `CI-Matchima-Options.dc.html` | อัตลักษณ์ · เทียบ A / B / C (ใช้ B) | 1440 |
| `MC-Decisions.dc.html` | ข้อสรุปและผังเว็บ | 1440 |

## ② เรียนธรรม · ปริยัติ ปฏิบัติ ปฏิเวธ หอไตร

| ไฟล์ | หน้า | กว้าง |
|---|---|---|
| `OnlineHomeV3.dc.html` | Matchima.org · หน้าแรก | 1440 |
| `OnlineHomeV3M.dc.html` | Matchima.org · หน้าแรก · มือถือ | 390 |
| `OnlineLogin.dc.html` | /login · เข้าสู่ระบบ · มือถือ | 390 |
| `TipiTree.dc.html` | Matchima.org/knowledge/tipitaka · โครงพระไตรปิฎก (v2) | 1440 |
| `TipiTreeAll.dc.html` | Matchima.org/knowledge/tipitaka · พระไตรปิฎก · เดสก์ท็อป · กางทั้งหมด | 1440 |
| `TipiTreeReader.dc.html` | Matchima.org/knowledge/tipitaka/read · ห้องอ่านพระไตรปิฎก (v2) | 1440 |
| `TipiVolMap.dc.html` | Matchima.org/knowledge/tipitaka/volumes · Matchima.org/knowledge/tipitaka/volumes/:n · รายเล่ม · เดสก์ท็อป | 1440 |
| `TipiVolModal.dc.html` | Matchima.org/knowledge/tipitaka/volumes · Matchima.org/knowledge/tipitaka/volumes/:n · รายเล่ม · เดสก์ท็อป · สถานะ: สารบ | 1440 |
| `TipiTreeM.dc.html` | Matchima.org/knowledge/tipitaka · พระไตรปิฎก · มือถือ | 390 |
| `TipiTreeMV.dc.html` | Matchima.org/knowledge/tipitaka · พระไตรปิฎก · มือถือ · กางทั้งหมด | 390 |
| `TipiReaderM.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นสารบัญ (เปิดจากปุ่มสารบัญ) | 390 |
| `OnlineRead.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ | 390 |
| `OnlineReadSettings.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นตัวอักษร | 390 |
| `OnlineReadSource.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นที่มาและการอ้างอิง | 390 |
| `OnlineReadSelect.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · เลือกข้อความ | 390 |
| `OnlineReadParallel.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · คู่ บาลี/ไทย | 390 |
| `OnlineReadPaper.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · พื้นหลังกระดาษ | 390 |
| `OnlineReadDark.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · พื้นหลังมืด | 390 |
| `OnlineReadEnd.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · จบพระสูตร | 390 |
| `LibSearch.dc.html` | Matchima.org/search · ค้นหา · มือถือ | 390 |
| `LibSearchEmpty.dc.html` | Matchima.org/search · ค้นหา · มือถือ · สถานะ: ไม่พบ | 390 |
| `LibSources.dc.html` | Matchima.org/knowledge/sources/:id · ที่มาและสิทธิ์ของฉบับ (แม่แบบ) · มือถือ · สถานะ: รายการฉบับทั้งหมด | 390 |
| `LibSource.dc.html` | Matchima.org/knowledge/sources/:id · ที่มาและสิทธิ์ของฉบับ (แม่แบบ) · มือถือ | 390 |
| `LibRef.dc.html` | Matchima.org/knowledge/ref · อ้างอิงถาวรของตัวบท (v2) | 1440 |
| `LibMethod.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · มือถือ | 390 |
| `OnlineTibetan.dc.html` | Matchima.org/knowledge/mahayana · Matchima.org/knowledge/vajrayana · Matchima.org/knowledge/kangyur · Matchima.org/knowledge/tengyur · มหายาน · วัชรยาน · | 390 |
| `LibSearchDesktop.dc.html` | Matchima.org/search · ค้นหา · เดสก์ท็อป | 1280 |
| `AskDeskHome.dc.html` | Matchima.org/ask · ถาม AI จากคัมภีร์ (v2) | 1440 |
| `AskDeskChat.dc.html` | Matchima.org/ai · ถาม AI · เดสก์ท็อป · สถานะ: บทสนทนา · สมาชิก | 1440 |
| `AskDeskSources.dc.html` | Matchima.org/ai · ถาม AI · เดสก์ท็อป · สถานะ: แผงแหล่งอ้างอิง · สมาชิก | 1440 |
| `ReadDeskAI.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · เดสก์ท็อป · แผงถาม AI | 1440 |
| `AskMobileHome.dc.html` | Matchima.org/ai · ถาม AI · มือถือ · ผู้เยี่ยมชม (โควตา ๓ คำถามต่อวัน) | 390 |
| `AskMobileChat.dc.html` | Matchima.org/ai · ถาม AI · มือถือ · สถานะ: บทสนทนา · สมาชิก | 390 |
| `AskMobileHistory.dc.html` | Matchima.org/ai/history · Matchima.org/ai/:thread · ประวัติและบทสนทนา · มือถือ | 390 |
| `ReadAiSheet.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นถาม AI | 390 |
| `OnlineAskQuota.dc.html` | Matchima.org/ai · ถาม AI · มือถือ · สถานะ: ครบโควตาวันนี้ | 390 |
| `OnlineRefuse.dc.html` | Matchima.org/ai · ถาม AI · มือถือ · สถานะ: ไม่พบหลักฐาน | 390 |
| `OnlineMe.dc.html` | Matchima.org/me · ของฉัน · มือถือ | 390 |
| `OnlineWorkspace.dc.html` | Matchima.org/me · ของฉัน · มือถือ · สถานะ: ที่คั่นและไฮไลต์ | 390 |
| `OnlineStateBrowser.dc.html` | /login · เข้าสู่ระบบ · มือถือ · สถานะ: เปิดจากเบราว์เซอร์ | 390 |
| `OnlineStateEmpty.dc.html` | Matchima.org/me · ของฉัน · มือถือ · สถานะ: สถานะ · ว่าง | 390 |
| `OnlineStateLoading.dc.html` | Matchima.org · หน้าแรก · มือถือ · สถานะ: สถานะ · กำลังโหลด | 390 |
| `OnlineStateError.dc.html` | Matchima.org · หน้าแรก · มือถือ · สถานะ: สถานะ · ผิดพลาด | 390 |
| `OnlineStateNotFound.dc.html` | /id/:corpus/:ref · ลิงก์ถาวร · มือถือ · สถานะ: ไม่พบเลขอ้างอิง | 390 |
| `OnlineNotFound.dc.html` | Matchima.org · หน้าแรก · มือถือ · สถานะ: ไม่พบหน้า | 390 |
| `OnlineAbout.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · มือถือ | 390 |
| `OnlineMethodology.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · มือถือ | 390 |
| `OnlineContact.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · มือถือ | 390 |
| `OnlineLegal.dc.html` | /privacy · /terms · นโยบาย · มือถือ | 390 |
| `OnlineChangelog.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · มือถือ | 390 |
| `OnlineMeDesktop.dc.html` | Matchima.org/me · ของฉัน · เดสก์ท็อป | 1280 |
| `PariyattiHome.dc.html` | Matchima.org/pariyatti · ปริยัติ (v2) | 1440 |
| `PariyattiTrack.dc.html` | Matchima.org/pariyatti/track · สายและชั้น (v2) | 1440 |
| `PariyattiLesson.dc.html` | Matchima.org/pariyatti/lesson · บทเรียนธรรม (v2) | 1440 |
| `PariyattiHomeM.dc.html` | Matchima.org/pariyatti · ปริยัติ · มือถือ | 390 |
| `PariyattiLessonM.dc.html` | Matchima.org/pariyatti/:สาย/:level/:lesson · บทเรียน (แม่แบบ) · มือถือ | 390 |
| `PatipattiHome.dc.html` | Matchima.org/patipatti · ปฏิบัติ (v2) | 1440 |
| `PativedhaHome.dc.html` | Matchima.org/pativedha · ปฏิเวธ (v2) | 1440 |
| `PatipattiHomeM.dc.html` | Matchima.org/patipatti · ปฏิบัติ · มือถือ | 390 |
| `PativedhaHomeM.dc.html` | Matchima.org/pativedha · ผลของการปฏิบัติตามคัมภีร์ · ปฏิเวธ (เมนูหลัก) · มือถือ | 390 |
| `HoTraiHome.dc.html` | Matchima.org/knowledge · หอไตร (v2) | 1440 |
| `HoTraiHomeM.dc.html` | Matchima.org/knowledge · หอไตร · มือถือ | 390 |
| `PatipattiCourse.dc.html` | Matchima.org/patipatti/course/:id · คอร์ส · ตัวจับเวลา (แม่แบบ) · เดสก์ท็อป | 1440 |
| `PatipattiCourseM.dc.html` | Matchima.org/patipatti/course/:id · คอร์ส · ตัวจับเวลา (แม่แบบ) · มือถือ | 390 |
| `BuddhismHub.dc.html` | Matchima.org/knowledge · หอไตร · เดสก์ท็อป · สถานะ: หอไตร › พุทธศาสนา | 1440 |
| `Mahayana.dc.html` | Matchima.org/knowledge/mahayana · พุทธมหายาน · เปิดเมื่อมีฉบับที่ตรวจสิทธิ์แล้ว | 1440 |
| `Vajrayana.dc.html` | Matchima.org/knowledge/vajrayana · พุทธวัชรยาน · เปิดเมื่อมีฉบับที่ตรวจสิทธิ์แล้ว | 1440 |
| `OnlineAboutDesktop.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · เดสก์ท็ | 1440 |
| `ChangelogDesktop.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · เดสก์ท็ | 1440 |
| `ContactDesktop.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · เดสก์ท็ | 1440 |
| `OnlineLoginDesktop.dc.html` | /login · เข้าสู่ระบบ · เดสก์ท็อป | 1440 |
| `MethodologyDesktop.dc.html` | /about · /methodology · /changelog · /contact · /support · เกี่ยวกับ · หลักการ · บันทึกการเปลี่ยนแปลง · ติดต่อ · เดสก์ท็ | 1440 |
| `OnlineLegalDesktop.dc.html` | /privacy · /terms · นโยบาย · เดสก์ท็อป | 1440 |
| `RefuseDesktop.dc.html` | Matchima.org/ai · ถาม AI · เดสก์ท็อป · สถานะ: ไม่พบหลักฐาน | 1440 |
| `WorkspaceDesktop.dc.html` | Matchima.org/me · ของฉัน · เดสก์ท็อป · สถานะ: ที่คั่นและไฮไลต์ | 1440 |
| `LibSourcesDesktop.dc.html` | Matchima.org/knowledge/sources · ฉบับและที่มา (v2) | 1440 |
| `LibSourceDesktop.dc.html` | Matchima.org/knowledge/sources/:id · ที่มาและสิทธิ์ของฉบับ (แม่แบบ) · เดสก์ท็อป | 1440 |
| `TibetanDesktop.dc.html` | Matchima.org/knowledge/mahayana · Matchima.org/knowledge/vajrayana · Matchima.org/knowledge/kangyur · Matchima.org/knowledge/tengyur · มหายาน · วัชรยาน · | 1440 |
| `OnlineStatesDesktop.dc.html` | Matchima.org · หน้าแรก · เดสก์ท็อป · สถานะ: สถานะของหน้า | 1440 |
| `PariyattiTrackM.dc.html` | Matchima.org/pariyatti/:สาย · สายการศึกษา (แม่แบบ: นักธรรม) · มือถือ | 390 |
| `PariyattiLevel.dc.html` | Matchima.org/pariyatti/:สาย/:level · ชั้น (แม่แบบ: นักธรรมตรี) · เดสก์ท็อป | 1440 |
| `PatipattiStart.dc.html` | Matchima.org/patipatti/start · เริ่มต้นปฏิบัติ (v2) | 1440 |
| `PatipattiSafety.dc.html` | Matchima.org/patipatti/safety · ข้อควรระวัง (v2) | 1440 |
| `PatipattiWay.dc.html` | Matchima.org/patipatti/:แนว/:วิธี · แนวทาง (แม่แบบ: สมถะ › อานาปานสติ) · เดสก์ท็อป | 1440 |
| `HoTraiAttha.dc.html` | Matchima.org/knowledge/atthakatha · Matchima.org/knowledge/tika · Matchima.org/knowledge/anutika · Matchima.org/knowledge/companion-texts · อรรถกถา · ฎีก | 1440 |
| `HoTraiDict.dc.html` | Matchima.org/knowledge/dict · พจนานุกรมบาลี-ไทย · เดสก์ท็อป · สถานะ: รอตรวจสิทธิ์พจนานุกรม | 1440 |
| `OnlineHomeEn.dc.html` | Matchima.org/en · /zh · หน้าแรกภาษาอังกฤษ · จีน (ซ่อนจนมีเนื้อหาแปลที่ตรวจแล้ว) · เดสก์ท็อป | 1440 |
| `PariyattiLevelM.dc.html` | Matchima.org/pariyatti/:สาย/:level · ชั้น (แม่แบบ: นักธรรมตรี) · มือถือ | 390 |
| `PatipattiStartM.dc.html` | Matchima.org/patipatti/start · เริ่มต้นปฏิบัติ · มือถือ | 390 |
| `PatipattiSafetyM.dc.html` | Matchima.org/patipatti/safety · คำเตือนสภาวะทางจิต · มือถือ | 390 |
| `PatipattiWayM.dc.html` | Matchima.org/patipatti/:แนว/:วิธี · แนวทาง (แม่แบบ: สมถะ › อานาปานสติ) · มือถือ | 390 |
| `HoTraiAtthaM.dc.html` | Matchima.org/knowledge/atthakatha · Matchima.org/knowledge/tika · Matchima.org/knowledge/anutika · Matchima.org/knowledge/companion-texts · อรรถกถา · ฎีก | 390 |
| `HoTraiDictM.dc.html` | Matchima.org/knowledge/dict · พจนานุกรมบาลี-ไทย · มือถือ · สถานะ: รอตรวจสิทธิ์พจนานุกรม | 390 |
| `OnlineHomeEnM.dc.html` | Matchima.org/en · /zh · หน้าแรกภาษาอังกฤษ · จีน (ซ่อนจนมีเนื้อหาแปลที่ตรวจแล้ว) · มือถือ | 390 |
| `TipiVolMapM.dc.html` | Matchima.org/knowledge/tipitaka/volumes · รายเล่ม ๔๕ เล่ม · มือถือ | 390 |
| `AskDeskQuota.dc.html` | Matchima.org/ai · ถาม AI · เดสก์ท็อป · สถานะ: ครบโควตาวันนี้ (ผู้เยี่ยมชม ๓ คำถาม) | 1440 |
| `AskDeskHistory.dc.html` | Matchima.org/ai/history · Matchima.org/ai/:thread · ประวัติการถาม · เดสก์ท็อป | 1440 |
| `ReadDeskSearch.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · เดสก์ท็อป · แผงค้นในเล่ม | 1440 |
| `ReadDeskDict.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · เดสก์ท็อป · แผงพจนานุกรม | 1440 |
| `ReadDeskMarks.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · เดสก์ท็อป · แผงที่คั่น | 1440 |
| `ReadDeskCite.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · เดสก์ท็อป · แผงที่มาและการอ้างอิง | 1440 |
| `ReadDeskType.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · เดสก์ท็อป · แผงตัวอักษรและการแสดงผล | 1440 |
| `ReadMobToc.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นสารบัญ | 390 |
| `ReadMobSearch.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นค้นในเล่ม | 390 |
| `ReadMobDict.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นพจนานุกรม | 390 |
| `ReadMobMarks.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · มือถือ · แผ่นที่คั่น | 390 |
| `OnlineHomeV3Pad.dc.html` | Matchima.org · หน้าแรก Matchima.org · iPad | 820 |
| `HoTraiHomePad.dc.html` | Matchima.org/knowledge · หอไตร · iPad | 820 |
| `TipiTreePad.dc.html` | Matchima.org/knowledge/tipitaka · พระไตรปิฎก · iPad | 820 |
| `TipiTreeReaderPad.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · สารบัญเปิด · iPad | 820 |
| `ReadDeskAIPad.dc.html` | Matchima.org/knowledge/tipitaka/:ปิฎก/:หมวด/:เรื่อง · ห้องอ่าน · แผงถาม AI · iPad | 820 |
| `LibSearchDesktopPad.dc.html` | Matchima.org/search · ค้นหา · iPad | 820 |
| `AskDeskHomePad.dc.html` | Matchima.org/ai · ถาม AI · ผู้เยี่ยมชม (โควตา ๓ คำถามต่อวัน) · iPad | 820 |
| `AskDeskChatPad.dc.html` | Matchima.org/ai · ถาม AI · สถานะ: บทสนทนา · สมาชิก · iPad | 820 |
| `PariyattiHomePad.dc.html` | Matchima.org/pariyatti · ปริยัติ · iPad | 820 |
| `PariyattiLessonPad.dc.html` | Matchima.org/pariyatti/:สาย/:level/:lesson · บทเรียน (แม่แบบ) · iPad | 820 |
| `PatipattiHomePad.dc.html` | Matchima.org/patipatti · ปฏิบัติ · iPad | 820 |
| `PativedhaHomePad.dc.html` | Matchima.org/pativedha · ผลของการปฏิบัติตามคัมภีร์ · ปฏิเวธ (เมนูหลัก) · iPad | 820 |
| `HoTraiDictPad.dc.html` | Matchima.org/knowledge/dict · พจนานุกรมบาลี-ไทย · สถานะ: รอตรวจสิทธิ์พจนานุกรม · iPad | 820 |
| `HoTraiAtthaPad.dc.html` | Matchima.org/knowledge/atthakatha · Matchima.org/knowledge/tika · Matchima.org/knowledge/anutika · Matchima.org/knowledge/companion-texts · อรรถกถา · ฎีก · iPad | 820 |
| `OnlineLoginDesktopPad.dc.html` | /login · เข้าสู่ระบบ · iPad | 820 |
| `OnlineMeDesktopPad.dc.html` | Matchima.org/me · ของฉัน · iPad | 820 |

## ③ ร่วมบุญ · /giving · LINE · หลังบ้าน

| ไฟล์ | หน้า | กว้าง |
|---|---|---|
| `UI-Web-Home.dc.html` | /giving · ภาพรวมร่วมบุญ · เดสก์ท็อป | 1440 |
| `UI-Web-Need.dc.html` | /giving/needs/[id] · รายละเอียดรายการ · เดสก์ท็อป | 1440 |
| `UI-Mobile-Give.dc.html` | /giving/needs/[id]/give · ร่วมบุญ + แนบสลิป · มือถือ / LIFF | 390 |
| `UI-Mobile-MonkRequest.dc.html` | LIFF · พระแจ้งความต้องการ | 390 |
| `UI-Web-Needs.dc.html` | /giving/needs · รายการร่วมบุญ · เดสก์ท็อป | 1440 |
| `UI-Web-Temple.dc.html` | /giving/temples/[id] · หน้าวัด · เดสก์ท็อป | 1440 |
| `UI-Web-About.dc.html` | /giving/transparency · ความโปร่งใส · เดสก์ท็อป | 1440 |
| `UI-M-Home.dc.html` | /giving · ภาพรวมร่วมบุญ · มือถือ | 390 |
| `UI-M-Need.dc.html` | /giving/needs/[id] · รายละเอียดรายการ · มือถือ | 390 |
| `UI-M-MyGiving.dc.html` | /me/giving · บุญของฉัน · มือถือ | 390 |
| `UI-L1-Merit.dc.html` | LIFF · เลือกทำบุญ | 390 |
| `UI-L0-Role.dc.html` | LIFF · เลือกบทบาท | 390 |
| `UI-RM-Sangha.dc.html` | LINE OA · Rich Menu พระ/วัด (หลังยืนยันตัวตน) | 390 |
| `UI-M0-Verify.dc.html` | LIFF · ยืนยันตัวตนพระ | 390 |
| `UI-M2-MyRequests.dc.html` | LIFF · คำขอของฉัน | 390 |
| `UI-T0-Onboard.dc.html` | LIFF · ลงทะเบียนวัด | 390 |
| `UI-T1-Home.dc.html` | LIFF · งานของวัด | 390 |
| `UI-T2-NewNeed.dc.html` | LIFF · แจ้งความต้องการของวัด | 390 |
| `UI-T3-Endorse.dc.html` | LIFF · เจ้าอาวาสรับรอง | 390 |
| `UI-T4-Proof.dc.html` | LIFF · แนบหลักฐาน | 390 |
| `UI-T5-Temple.dc.html` | LIFF · ข้อมูลวัดและสมาชิก | 390 |
| `UI-A1-Queue.dc.html` | /admin/giving · คิวตรวจสอบ | 1280 |
| `UI-A2-Identity.dc.html` | /admin/giving/identity · ตรวจวัดและตัวตนพระ | 1280 |
| `UI-A3-Slips.dc.html` | /admin/giving/slips · ยืนยันยอด / สลิป | 1280 |
| `UI-A4-Overdue.dc.html` | /admin/giving/overdue · วัดค้างหลักฐาน | 1280 |
| `UI-A5-Audit.dc.html` | /admin/audit · Audit Log | 1280 |
| `UI-M-Needs.dc.html` | /giving/needs · รายการร่วมบุญ + แผงกรอง · มือถือ | 390 |
| `UI-M-Temple.dc.html` | /giving/temples/[id] · หน้าวัด · มือถือ | 390 |
| `UI-M-About.dc.html` | /giving/transparency · ความโปร่งใส · มือถือ | 390 |
| `MC-Give.dc.html` | /giving/needs/[id]/give · ร่วมบุญ + แนบสลิป · เดสก์ท็อป | 1440 |
| `MC-MyGiving.dc.html` | /me/giving · บุญของฉัน · เดสก์ท็อป | 1440 |

## ④ สมาชิก · สนับสนุน · ห้องอ่านจากคลัง · LINE · หลังบ้าน

| ไฟล์ | หน้า | กว้าง |
|---|---|---|
| `MC-Signup.dc.html` | /signup · สมัครสมาชิก · เดสก์ท็อป | 1440 |
| `MC-Account.dc.html` | /me/account · บัญชี · เดสก์ท็อป | 1440 |
| `MC-Signup-M.dc.html` | /signup · สมัครสมาชิก · มือถือ | 390 |
| `MC-Onboard-M.dc.html` | /welcome · ตั้งค่าครั้งแรกหลังสมัคร · มือถือ | 390 |
| `MC-Account-M.dc.html` | /me/account · บัญชี · มือถือ | 390 |
| `MC-Support.dc.html` | /support · สนับสนุน Matchima.org (บริจาคให้มูลนิธิ) · เดสก์ท็อป | 1440 |
| `MC-Support-M.dc.html` | /support · สนับสนุน Matchima.org · มือถือ | 390 |
| `MC-Support-Done-M.dc.html` | /support · ส่งสลิปแล้ว · มือถือ | 390 |
| `MC-Read-External.dc.html` | /library/[corpus]/[ref] · ห้องอ่าน · เอกสารจากคลัง arnon.online · เดสก์ท็อป | 1440 |
| `MC-Read-External-M.dc.html` | /library/[corpus]/[ref] · ห้องอ่าน · เอกสารจากคลัง arnon.online · มือถือ | 390 |
| `MC-Read-External-Down-M.dc.html` | /library/[corpus]/[ref] · ห้องอ่าน · สถานะ: ดึงจากคลังไม่ได้ · มือถือ | 390 |
| `MC-RM-Visitor.dc.html` | LINE OA · Rich Menu ผู้เยี่ยมชม | 390 |
| `MC-RM-Member.dc.html` | LINE OA · Rich Menu สมาชิก | 390 |
| `MC-Admin-Texts.dc.html` | Admin · ฉบับและสิทธิ์ (หอไตร) | 1280 |
| `MC-Admin-Courses.dc.html` | Admin · หลักสูตรและบทเรียน (ปริยัติ) | 1280 |
| `MC-Admin-AI.dc.html` | Admin · ถาม AI | 1280 |
| `MC-Admin-Members.dc.html` | Admin · สมาชิกและคำขอข้อมูล | 1280 |
| `MC-Onboard.dc.html` | /welcome · ตั้งค่าครั้งแรกหลังสมัคร · เดสก์ท็อป | 1440 |
| `MC-Support-Done.dc.html` | /support · ส่งสลิปแล้ว · เดสก์ท็อป | 1440 |
| `MC-Board.dc.html` | /pativedha/board · ลานสนทนา · รายการกระทู้ · เดสก์ท็อป | 1440 |
| `MC-Board-M.dc.html` | /pativedha/board · ลานสนทนา · มือถือ | 390 |
| `MC-Board-Pad.dc.html` | /pativedha/board · ลานสนทนา · iPad | 820 |
| `MC-Board-Thread.dc.html` | /pativedha/board/t/[id] · กระทู้ (สมาชิก) · รูป เสียง ลิงก์วิดีโอ แท็กพระสูตร · เดสก์ท็อป | 1440 |
| `MC-Board-Thread-M.dc.html` | /pativedha/board/t/[id] · กระทู้ (สมาชิก) · มือถือ | 390 |
| `MC-Board-Thread-Pad.dc.html` | /pativedha/board/t/[id] · กระทู้ · iPad | 820 |
| `MC-Board-Thread-Guest.dc.html` | /pativedha/board/t/[id] · กระทู้ · ผู้เยี่ยมชม · เดสก์ท็อป | 1440 |
| `MC-Board-Thread-Guest-M.dc.html` | /pativedha/board/t/[id] · กระทู้ · ผู้เยี่ยมชม · มือถือ | 390 |
| `MC-Board-New.dc.html` | /pativedha/board/new · ตั้งกระทู้ · เดสก์ท็อป | 1440 |
| `MC-Board-New-M.dc.html` | /pativedha/board/new · ตั้งกระทู้ · มือถือ | 390 |
| `MC-Board-New-Pad.dc.html` | /pativedha/board/new · ตั้งกระทู้ · iPad | 820 |
| `MC-Board-Report.dc.html` | กระทู้ · หน้าต่างแจ้งตรวจสอบ · เดสก์ท็อป | 1440 |
| `MC-Board-Report-M.dc.html` | กระทู้ · แจ้งตรวจสอบ · มือถือ | 390 |
| `MC-Board-Mine.dc.html` | /me/board · กระทู้ของฉัน · สถานะการตรวจ · เดสก์ท็อป | 1440 |
| `MC-Board-Mine-M.dc.html` | /me/board · กระทู้ของฉัน · มือถือ | 390 |
| `MC-Board-Notif.dc.html` | /me/board · แจ้งเตือนจากลานสนทนา · เดสก์ท็อป | 1440 |
| `MC-Board-Notif-M.dc.html` | /me/board · แจ้งเตือน · มือถือ | 390 |
| `MC-Admin-Board.dc.html` | Admin · ลานสนทนา · คิวตรวจ | 1280 |
| `ReadDeskBoard.dc.html` | ห้องอ่าน · แผงกระทู้ที่อ้างข้อนี้ (เปิดจากแผงอ้างอิง) · เดสก์ท็อป | 1440 |
| `ReadDeskBoardPad.dc.html` | ห้องอ่าน · แผงกระทู้ที่อ้างข้อนี้ · iPad | 820 |
| `ReadMobBoard.dc.html` | ห้องอ่าน · กระทู้ที่อ้างข้อนี้ · มือถือ | 390 |
| `MC-Live.dc.html` | /pativedha/live · ห้องสนทนาสด · รายการและตาราง · เดสก์ท็อป | 1440 |
| `MC-Live-M.dc.html` | /pativedha/live · ห้องสนทนาสด · มือถือ | 390 |
| `MC-Live-Pad.dc.html` | /pativedha/live · ห้องสนทนาสด · iPad | 820 |
| `MC-Live-Room.dc.html` | /pativedha/live/[id] · ในห้อง (ผู้ฟัง) · เดสก์ท็อป | 1440 |
| `MC-Live-Room-M.dc.html` | /pativedha/live/[id] · ในห้อง (ผู้ฟัง) · มือถือ | 390 |
| `MC-Live-Room-Pad.dc.html` | /pativedha/live/[id] · ในห้อง · iPad | 820 |
| `MC-Live-Join.dc.html` | /pativedha/live/[id] · ก่อนขึ้นพูด · เดสก์ท็อป | 1440 |
| `MC-Live-Join-M.dc.html` | /pativedha/live/[id] · ก่อนขึ้นพูด · มือถือ | 390 |
| `MC-Live-Host.dc.html` | /pativedha/live/[id] · ในห้อง (ผู้ดูแลห้อง) · เดสก์ท็อป | 1440 |
| `MC-Live-Host-M.dc.html` | /pativedha/live/[id] · ในห้อง (ผู้ดูแลห้อง) · มือถือ | 390 |
| `MC-Live-Ended-M.dc.html` | /pativedha/live/[id] · ห้องจบแล้ว · มือถือ | 390 |
| `MC-Admin-Live.dc.html` | Admin · ห้องสนทนาสด · ตารางห้อง ยกเลิกห้อง และผู้ดูแลห้อง | 1280 |
