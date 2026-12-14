import type { Metadata } from 'next';
import Link from 'next/link';
import { PrivacyActions } from '@/components/privacy-actions';
import { LegalPage } from '@/components/site/legal-page';
import { site } from '@/i18n/th-site';
import { api } from '@/lib/api';
import { isPreview } from '@/lib/site-mode';

export const metadata: Metadata = { title: site.legal.privacyTitle };
export const dynamic = 'force-dynamic';

/** /privacy — structure only, text waits for the lawyer. Signed-in users keep PDPA export / delete (P10-1). */
export default async function Privacy() {
  const signedIn = await api('/me', { auth: true }).then(
    () => true,
    () => false,
  );
  return (
    <LegalPage
      current="privacy"
      title={site.legal.privacyTitle}
      sections={site.legal.privacySections}
    >
      {signedIn ? (
        <PrivacyActions />
      ) : isPreview() ? null : (
        <p>
          <Link href="/login?next=%2Fprivacy" className="underline">
            เข้าสู่ระบบ
          </Link>{' '}
          เพื่อดาวน์โหลดหรือลบข้อมูลของท่าน
        </p>
      )}
    </LegalPage>
  );
}
