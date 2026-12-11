import type { Metadata } from 'next';
import Link from 'next/link';
import { PlaceholderPage } from '@/components/site/placeholder-page';
import { LINE_OA_URL } from '@/lib/env';

export const metadata: Metadata = { title: 'ติดต่อเรา' };

export default function Contact() {
  return (
    <PlaceholderPage title="ติดต่อเรา">
      <p>
        ติดต่อทีมงานทาง <a href={LINE_OA_URL}>LINE Official Account</a> หรือ{' '}
        <Link href="/giving/report">แจ้งรายการน่าสงสัย</Link>
      </p>
    </PlaceholderPage>
  );
}
