import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/site/placeholder-page';

export const metadata: Metadata = { title: 'ข้อกำหนดการใช้งาน' };

export default function Terms() {
  return (
    <PlaceholderPage title="ข้อกำหนดการใช้งาน">
      <p>
        Sahadhammika เป็นพื้นที่แสดงความต้องการของวัดที่ผ่านการตรวจสอบ ผู้ร่วมบุญโอนเงินเข้าบัญชีวัดหรือมูลนิธิพันธมิตรโดยตรง
        แพลตฟอร์มไม่รับ ไม่ถือ และไม่โอนเงินแทนผู้ใด
      </p>
      <p>สิทธิลดหย่อนภาษีเป็นไปตามระบบ e-Donation ของกรมสรรพากร และออกโดยผู้รับเงินเท่านั้น</p>
    </PlaceholderPage>
  );
}
