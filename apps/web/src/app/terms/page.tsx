import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/legal-page';
import { site } from '@/i18n/th-site';

export const metadata: Metadata = { title: site.legal.termsTitle };

/** /terms — same layout as /privacy (board OnlineLegalDesktop); text waits for the lawyer. */
export default function Terms() {
  return (
    <LegalPage current="terms" title={site.legal.termsTitle} sections={site.legal.termsSections} />
  );
}
