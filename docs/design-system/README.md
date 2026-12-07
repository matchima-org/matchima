# Matchima

> Spelling: **Matchima** — Latin spelling of มัชฌิมา (Pali *majjhimā*, "the middle", as in the Middle Way). Always this spelling in Latin script. Renamed from "Sahadhammika" (สหธรรมิก) on 2026-12-08.

**มัชฌิมา — การเกื้อกูลกันด้วยศรัทธา ให้ผู้ที่ต้องการความช่วยเหลือได้รับการสนับสนุนอย่างถูกต้องและโปร่งใส**

Matchima is a verified giving platform that connects Thai temples and monks with lay donors. The identity should feel **calm, trustworthy and humble**: like a well-kept temple ledger, not a fundraising campaign. It must never look flashy, urgent-for-the-sake-of-it, or commercial. This is a first, small system (v1): one light theme, twelve colours, seven text styles. The logo is the Dharmachakra Lamp (see Logo).

## Brand principles

1. **โปร่งใสก่อนสวยงาม — Proof over polish.** Show who posted, who endorsed, who verified, and where the money goes before anything decorative.
2. **สงบ ไม่เร่งเร้า — Calm, not pushy.** No countdown timers in red, no "only 3 left!" pressure, no guilt. Urgency is stated as a fact ("เหลือ 5 วัน").
3. **เคารพ — Respectful.** Monks, abbots and temples are addressed with proper Thai honorifics. Imagery never shows a sick monk's face or medical documents.
4. **อ่านง่ายสำหรับทุกวัย — Legible for every age.** Many abbots and donors are older. Default body is 16px; abbot screens use `body-lg` (18px). Touch targets ≥ `space-12` (48px).

## Voice & wording

- Thai first. Plain, polite, short sentences. Use ครับ/ค่ะ sparingly in UI; use them in LINE messages.
- Donors **ร่วมบุญ** (not "ซื้อ", not "สนับสนุนแคมเปญ"). Use **อนุโมทนาบุญ** to thank.
- Needs are written as facts: "ค่าไฟฟ้าเดือนพฤศจิกายน 3,200 บาท", not emotional appeals.
- **Vinaya-sensitive:** screens used by monks never say "ขอเงิน" or "ขอบริจาค". Use **แจ้งความต้องการ**. Money always "เข้าบัญชีวัด" — never imply a monk receives it. Final wording for monk and abbot screens is approved by the platform's monk advisor.
- Tax: say "ลดหย่อนภาษีได้ (e-Donation)" only on items whose receiver is enrolled. Never a blanket claim.

## Colour

Ivory `ground` with deep `ink` carries almost every screen. **`brand-maroon` with `brand-cream`** is the brand's own surface: logo, LINE OA icon, covers and anumodana certificates — never whole app screens. Inside the UI the working hues are used with intent:

- **`kasaya`** (robe ochre): progress bars, large blocks, illustration. Too light for small white text — use **`kasaya-deep`** for primary buttons (white label) and links.
- **`bodhi`** (leaf green) means *verified / done / proof received* and nothing else. A green badge must always be earned.
- **`alert`** is only for errors and overdue proof. Never decorative.
- `line` is for hairlines; `border` is for inputs (3:1 against ground).
- Status is never shown by colour alone: always a word ("ผ่านการตรวจ", "รอหลักฐาน").

## Type

- **Noto Serif Thai** (`display`, `title`) for page titles and the wordmark: dignified, printed feel.
- **IBM Plex Sans Thai Looped** for everything else. Looped Thai letterforms (มีหัว) read more easily for older users.
- Money uses the sans at `label` weight with thousand separators: 3,200 บาท.
- Both are Google Fonts; load `Noto Serif Thai:600` and `IBM Plex Sans Thai Looped:400;600`.

## Layout & shape

- Mobile first (LINE LIFF at 390px). Screen margin `space-4`; section gap `space-6`.
- Cards: `surface` on `ground`, `line` outline, `radius-lg`, no shadows.
- Buttons and inputs: `radius-md`, height ≥ 48px. One primary button per screen (`kasaya-deep`).
- Badges and chips: `radius-sm`. Flat surfaces, hairlines instead of shadows; no gradients.

## Imagery & iconography

- Real photos of temples and delivered items, taken by the temple. No stock photos of monks.
- Icons: simple 1.8px stroke line icons, rounded caps, in `ink`. No emoji in the product.
- Placeholder until a photo exists: a `line`-outlined `ground` box with the label "รูปวัด".

## Logo — Dharmachakra Lamp (ธรรมจักรประทีปบัว)

An eight-spoked Dharmachakra (the Noble Eightfold Path) whose hub holds a lotus lamp: a flame between two lotus petals on a base line. It reads as *the light of the Dhamma, passed on through shared giving*. Always exactly eight spokes.

| File (Logos group) | Use |
|---|---|
| `mark-on-maroon.svg` | Primary: brand-cream mark on brand-maroon |
| `mark-cream.svg` | Mark alone on maroon or dark grounds |
| `mark-maroon.svg` | Mark alone on ivory or white |
| `icon-line-oa.svg`, `icon-line-oa-640.png` | LINE OA profile icon (LINE crops to a circle; the mark sits inside the safe area) |
| `favicon.svg`, `favicon-512.png` | Favicon and app icon. Simplified: no knobs, no flame cut-out |

- **Lockup:** mark on the left, "Matchima" in Noto Serif Thai 600 on the right, "มัชฌิมา" beneath in the sans at `caption`. Gap between mark and text = half the mark's width.
- **Colours:** cream on maroon, or maroon on ivory/white. Never on photos, never gradients or gold-foil effects, never recoloured to kasaya or bodhi.
- **Clear space:** three knob diameters on every side. **Minimum size:** 24px; below 48px use `favicon.svg`.
- **Not an official seal:** wherever the logo appears publicly, the site states that Matchima is not a government body or an organ of the Sangha. Trademark clearance is pending legal review.
