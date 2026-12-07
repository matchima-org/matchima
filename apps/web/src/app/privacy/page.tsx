import type { Metadata } from 'next';
import { PrivacyActions } from '@/components/privacy-actions';
import { PlaceholderPage } from '@/components/site/placeholder-page';
import Link from 'next/link';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'นโยบายความเป็นส่วนตัว' };

export const dynamic = 'force-dynamic';

/** PDPA privacy notice — placeholder until legal review (BUILD_MVP Phase 10). Signed-in users get export/delete. */
export default async function Privacy() {
  const signedIn = await api('/me', { auth: true }).then(
    () => true,
    () => false,
  );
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
      {signedIn ? (
        <PrivacyActions />
      ) : (
        <p>
          <Link href="/login?next=%2Fprivacy">เข้าสู่ระบบ</Link> เพื่อดาวน์โหลดหรือลบข้อมูลของท่าน
        </p>
      )}
    </PlaceholderPage>
  );
}
