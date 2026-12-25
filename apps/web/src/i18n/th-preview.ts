/**
 * SITE_MODE=preview copy (DECISIONS MO-9-2). Factual only: says what is open and what is not, no dates or promises.
 * `banner` and `closed.body` are for a site whose corpus is the sample one; the `…RealCorpus` pair is the PO's wording
 * (2026-12-25, MO-14-1) for a site that reads the real Tipitaka text while the rest is still sample data.
 * Which pair shows: lib/preview-text.ts.
 */
export const preview = {
  banner: 'ฉบับทดลองแสดงผล · เนื้อหาในเว็บนี้เป็นข้อมูลตัวอย่าง ยังไม่เปิดเข้าสู่ระบบและร่วมบุญ',
  bannerRealCorpus:
    'ฉบับทดลองแสดงผล · ตัวบทพระไตรปิฎกเป็นของจริง ส่วนอื่นยังเป็นข้อมูลตัวอย่าง · ยังไม่เปิดเข้าสู่ระบบและร่วมบุญ',
  closed: {
    title: 'ส่วนนี้ยังไม่เปิดในฉบับทดลองแสดงผล',
    body: 'ฉบับนี้เปิดให้ดูหน้าตาและอ่านข้อมูลตัวอย่างเท่านั้น ยังไม่เปิดเข้าสู่ระบบ บันทึกข้อมูล หรือรับร่วมบุญ',
    bodyRealCorpus: 'ฉบับนี้เปิดให้ดูหน้าตาและอ่านเท่านั้น ยังไม่เปิดเข้าสู่ระบบ บันทึกข้อมูล หรือรับร่วมบุญ',
    cta: 'กลับหน้าแรก',
    metaTitle: 'ยังไม่เปิดในฉบับทดลองแสดงผล',
  },
} as const;
