import type { Metadata } from 'next';
import Link from 'next/link';
import { AskBox } from '@/components/ask/ask-box';
import { Shell } from '@/components/site/shell';
import { askCopy as t } from '@/i18n/th-ask';
import { site } from '@/i18n/th-site';
import { currentUser } from '@/lib/me';
import { quota } from './actions';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/**
 * /ai (AskDeskHome · AskDeskHomePad · AskMobileHome, chat/refuse/quota states). Questions are not stored for
 * anyone yet, so the history column (AskDeskHistory) is hidden.
 */
export default async function Ai({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').slice(0, 500);
  const member = !!(await currentUser());
  const { left, limit } = await quota(member);
  return (
    <Shell next="/ai" fab={false}>
      <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-5 py-10 md:px-10 lg:grid-cols-[260px_1fr]">
        <aside className="flex flex-col gap-3 text-[14px] lg:border-r lg:border-line lg:pr-6">
          <Link
            href="/ai"
            className="inline-flex min-h-touch items-center self-start rounded-full border border-border bg-surface px-4 font-semibold text-ink no-underline hover:text-ink"
          >
            {t.newQ}
          </Link>
          <p className="text-ink-muted">{member ? t.memberNote : t.visitorNote}</p>
          {!member && (
            <Link href="/login?next=%2Fai" className="font-semibold underline">
              {t.loginForMore}
            </Link>
          )}
        </aside>
        <div className="flex min-w-0 flex-col gap-4">
          <h1 className="text-[32px] leading-[1.35]">{t.title}</h1>
          <AskBox
            initial={{ q, result: null, left, limit, member }}
            examples={site.home.askExamples}
          />
        </div>
      </div>
    </Shell>
  );
}
