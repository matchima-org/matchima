import type { Metadata } from 'next';
import { AskBox } from '@/components/ask/ask-box';
import { Shell } from '@/components/site/shell';
import { askCopy as t } from '@/i18n/th-ask';
import { site } from '@/i18n/th-site';
import { currentUser } from '@/lib/me';
import { isPreview } from '@/lib/site-mode';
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
      <AskBox
        initial={{ q, result: null, left, limit, member }}
        examples={site.home.askExamples}
        canSignIn={!isPreview()}
      />
    </Shell>
  );
}
