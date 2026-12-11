import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPage } from '@/components/site/info-page';
import { PLACEHOLDER, site } from '@/i18n/th-site';

const c = site.contact;
export const metadata: Metadata = { title: c.title };

/**
 * /contact (boards ContactDesktop · OnlineContact). The board's form is not shown: there is no contact
 * address or mail service yet ([อีเมลติดต่อ] is a placeholder), and unfinished parts are hidden (DECISIONS MO-1-3).
 */
export default function Contact() {
  return (
    <InfoPage title={c.title} sub={c.sub}>
      <dl className="rounded-[12px] border border-line bg-surface p-4">
        <dt className="text-[13px] text-ink-muted">{c.email}</dt>
        <dd className="font-semibold">{PLACEHOLDER.email}</dd>
      </dl>
      <p className="text-ink-muted">{c.report}</p>
      <Link href="/giving/report" className="font-semibold">
        {c.giving}
      </Link>
    </InfoPage>
  );
}
