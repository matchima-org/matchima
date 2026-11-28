# Design — หน้าจอ UI (แบบหลัก)

30 หน้าจอใน `screens/` คือ **แบบอ้างอิง (reference markup)** จาก Design canvas ของ PO
เปิดในเบราว์เซอร์ได้ตรง ๆ (`open docs/design/screens/UI-Web-Home.dc.html`)

## กฎการใช้งานสำหรับ Developer

- **ห้าม copy HTML ไปใช้ตรง ๆ** ไฟล์เป็น inline style ทั้งหมด ให้สร้างใหม่เป็น React component + Tailwind ที่อ่าน token จาก `docs/design-system/tokens.json`
- ยึดตาม: layout, ลำดับข้อมูล, ข้อความ (copy) ภาษาไทย, สี, ตัวอักษร, สถานะของ component
- ข้อมูลในหน้าจอเป็นข้อมูลตัวอย่าง (ชื่อวัด ยอดเงิน) — ห้ามนำไป seed เป็นข้อมูลจริงโดยไม่ระบุว่าเป็น mock
- `<x-dc>` / `<helmet>` เป็น tag ของเครื่องมือออกแบบ ไม่ต้องสนใจ (`support.js` เป็น shim ให้เปิดดูได้)
- ถ้าหน้าจอขัดกับ `docs/PRD.md` หรือ `CLAUDE.md` → ถือเอกสารเป็นหลัก แล้วแจ้ง PO
- ถ้าต้องการหน้าจอที่ยังไม่มีในนี้ → ใช้ component เดิมจาก Design System และแจ้ง PO ว่าเป็นหน้าที่ยังไม่มีแบบ

## Responsive rules (บังคับ)

| ช่วงจอ | ชื่อ | Layout ที่ใช้ |
| --- | --- | --- |
| `< 640px` | มือถือ | แบบ `UI-M-*` / `UI-Mobile-*` |
| `640–1023px` | แท็บเล็ต | **ไม่มีแบบแยก** ใช้ layout มือถือ จัดกึ่งกลาง กว้างสุด 720px · grid การ์ดเพิ่มเป็น 2 คอลัมน์ได้ |
| `≥ 1024px` | Desktop | แบบ `UI-Web-*` (เนื้อหากว้างสุด 1200px) |

Tailwind: ใช้ breakpoint `sm: 640` และ `lg: 1024` เป็นหลัก (เขียนแบบ mobile-first)

1. **เว็บโยม: 1 route ใช้ได้ทุกขนาด** ห้ามแยก URL มือถือ (`/m/...`) และห้าม detect user-agent · คู่แบบที่ต้องตรงกัน:

| Route | Desktop | มือถือ |
| --- | --- | --- |
| `/` | UI-Web-Home | UI-M-Home |
| `/needs` | UI-Web-Needs | UI-M-Needs (ตัวกรองเป็น bottom sheet) |
| `/needs/[id]` | UI-Web-Need | UI-M-Need (ปุ่มร่วมบุญติดล่างจอ) |
| `/needs/[id]/give` | — (ใช้แบบมือถือ จัดกึ่งกลาง 480px) | UI-Mobile-Give |
| `/temples/[id]` | UI-Web-Temple | UI-M-Temple |
| `/about` | UI-Web-About | UI-M-About |
| `/me/giving` | — (ใช้แบบมือถือ จัดกึ่งกลาง 720px) | UI-M-MyGiving |

2. **Navigation:** Desktop ใช้ header เมนูบน · มือถือใช้ header โลโก้ + tab bar ล่าง (หน้าแรก · ทำบุญ · บุญของฉัน · ความโปร่งใส) · หน้ารายละเอียดใช้ปุ่มย้อนกลับแทน tab bar
3. **LIFF (`/liff/*`) ล็อก layout มือถือ** ถ้าเปิดบนจอกว้างให้จัดกึ่งกลาง กว้างสุด 480px ไม่ต้องทำ desktop
4. **Admin (`/admin/*`) รองรับเฉพาะ `≥ 1024px`** ถ้าจอเล็กกว่านั้นให้แสดงหน้าเต็ม: "กรุณาใช้คอมพิวเตอร์สำหรับงานตรวจสอบ" ห้ามบีบตารางให้เล็กลง
5. **ขนาดสัมผัสขั้นต่ำ 44×44px** ทุกปุ่มและลิงก์บนมือถือ · ตัวอักษรเนื้อหาไม่ต่ำกว่า 15px · input 16px (กัน iOS ซูม)
6. **รูปภาพ:** ใช้ `next/image` กำหนด `sizes` ตาม breakpoint · การ์ดบนมือถือใช้รูปสูง 120px, desktop 180px
7. **ทดสอบ:** ทุก PR ที่มี UI ต้องแนบ screenshot ที่ 390px และ 1440px (Playwright) · และต้องไม่มี horizontal scroll ที่ 360px

## กฎภาษา (บังคับทุกหน้า)

- ใช้ "ร่วมบุญ" / "อนุโมทนาบุญ" — ไม่ใช้ "บริจาคเงิน" ในปุ่มหลัก
- หน้าฝั่งพระ **ห้ามมีคำว่า "ขอเงิน"** ใช้ "แจ้งความต้องการ"
- ยอดเงินแสดงว่า "เข้าบัญชีวัด" หรือ "เข้าบัญชีมูลนิธิ" ตามผู้รับจริง
- ป้าย "ลดหย่อนภาษีได้" แสดงเฉพาะผู้รับที่ลงทะเบียน e-Donation แล้ว (C7)
- สีเขียว bodhi ใช้กับสถานะ "ตรวจสอบแล้ว" เท่านั้น
- Footer เว็บต้องมี "Sahadhammika ไม่ใช่หน่วยงานของรัฐ และไม่ใช่องค์กรของคณะสงฆ์"

## รายการหน้าจอ

### เว็บ (Desktop · ญาติโยม) → `apps/web` route สาธารณะ

| ไฟล์ | หน้า | Route เสนอ |
| --- | --- | --- |
| UI-Web-Home | หน้าแรก | `/` |
| UI-Web-Needs | รายการร่วมบุญ (ค้นหา/กรอง) | `/needs` |
| UI-Web-Need | รายละเอียดรายการ | `/needs/[id]` |
| UI-Web-Temple | หน้าวัด | `/temples/[id]` |
| UI-Web-About | ความโปร่งใส / วิธีตรวจสอบ | `/about` |

### มือถือ — ญาติโยม (layout มือถือของเว็บ และ LIFF `apps/web/app/liff/*`)

| ไฟล์ | หน้า |
| --- | --- |
| UI-RM-Lay | Rich menu โยม (ภาพ 2500×1686 สำหรับ LINE) |
| UI-L0-Role | เลือกบทบาท (ครั้งแรก) |
| UI-L1-Merit | เลือกทำบุญ (หมวด + ช่อง "เร็ว ๆ นี้") |
| UI-M-Home | หน้าแรกมือถือ |
| UI-M-Need | รายละเอียดรายการมือถือ |
| UI-M-Needs | รายการร่วมบุญมือถือ + bottom sheet ตัวกรอง |
| UI-M-Temple | หน้าวัดมือถือ |
| UI-M-About | ความโปร่งใสมือถือ |
| UI-Mobile-Give | ร่วมบุญ: QR ผู้รับ + แนบสลิป |
| UI-M-MyGiving | บุญของฉัน (ประวัติ + รายงานหลักฐาน) |

### มือถือ / LIFF — พระและวัด

| ไฟล์ | หน้า | บทบาท |
| --- | --- | --- |
| UI-RM-Sangha | Rich menu พระ/วัด | Monk, Steward, Abbot |
| UI-M0-Verify | ยืนยันตัวตนพระ (ใบสุทธิ + รูปคู่) | Monk |
| UI-Mobile-MonkRequest | พระแจ้งความต้องการ | Monk |
| UI-M2-MyRequests | คำขอของฉัน + สถานะ | Monk |
| UI-T0-Onboard | ลงทะเบียนวัด | Steward / Abbot |
| UI-T1-Home | งานของวัด | Steward |
| UI-T2-NewNeed | แจ้งความต้องการของวัด (ไวยาวัจกร) | Steward |
| UI-T3-Endorse | เจ้าอาวาสรับรอง | Abbot |
| UI-T4-Proof | แนบหลักฐานการใช้เงิน | Steward |
| UI-T5-Temple | ข้อมูลวัด สมาชิก บัญชีรับเงิน | Steward / Abbot |

### Admin (Desktop) → `apps/web/app/admin/*`

| ไฟล์ | หน้า |
| --- | --- |
| UI-A1-Queue | คิวตรวจสอบ (Need + ตัวตน) พร้อม checklist |
| UI-A2-Identity | วัดและพระ (ตรวจตัวตน, ผู้ตรวจ 2 คน) |
| UI-A3-Slips | ยืนยันยอด / สลิปที่ระบบตรวจไม่ผ่าน |
| UI-A4-Overdue | วัดค้างหลักฐาน (30 / 60 วัน) |
| UI-A5-Audit | Audit Log (append-only, อ่านอย่างเดียว) |

## สิ่งที่ไม่อยู่ใน repo

Wireframe รุ่นเก่า และหน้าสำรวจโลโก้ อยู่บน canvas ของ PO เท่านั้น — ไม่ใช่แบบที่ต้อง implement
