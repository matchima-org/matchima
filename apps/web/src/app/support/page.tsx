import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SupportForm } from '@/components/support/support-form';
import { Shell } from '@/components/site/shell';
import { supportCopy as t } from '@/i18n/th-support';
import { currentUser } from '@/lib/me';
import { supportEnabled } from '@/lib/support';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/** /support (MC-Support · MC-Support-M · MC-Support-Done). 404 while SUPPORT_ENABLED is not "true" (default). */
export default async function Support() {
  if (!supportEnabled()) notFound();
  const me = await currentUser();
  return (
    <Shell next="/support">
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-5 py-10 md:px-10">
        <h1 className="text-[32px] leading-[1.35]">{t.title}</h1>
        <p className="text-[17px] leading-[1.7]">{t.lead}</p>
        <p className="rounded-md bg-sand p-4 text-[15px]">
          {t.notGiving}{' '}
          <Link href="/giving/needs" className="font-semibold underline">
            {t.givingLink}
          </Link>{' '}
          {t.notGiving2}
        </p>
        <SupportForm signedIn={!!me} />
      </div>
    </Shell>
  );
}
