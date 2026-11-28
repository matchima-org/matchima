import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/site/placeholder-page';

export const metadata: Metadata = { title: 'นโยบายความเป็นส่วนตัว' };

/** PDPA privacy notice — placeholder until legal review (BUILD_MVP Phase 10). */
export default function Privacy() {
  return (
    <PlaceholderPage title="นโยบายความเป็นส่วนตัว">
      <p>เราเก็บข้อมูลเท่าที่จำเป็น: ชื่อที่แสดงใน LINE ประวัติการร่วมบุญ และสลิปการโอนเพื่อยืนยันยอด</p>
      <p>
        เอกสารยืนยันตัวตนและเอกสารทางการแพทย์ของพระสงฆ์เก็บในพื้นที่ส่วนตัว เปิดดูได้เฉพาะทีมตรวจสอบ
        และทุกการเปิดดูถูกบันทึก
      </p>
      <p>
        ท่านขอสำเนาข้อมูลของท่าน หรือขอลบข้อมูลได้
        ประวัติการเงินที่ต้องเก็บตามหลักความโปร่งใสจะถูกทำให้ไม่ระบุตัวตนแทนการลบ
      </p>
    </PlaceholderPage>
  );
}
