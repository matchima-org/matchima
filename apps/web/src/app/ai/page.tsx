import type { Metadata } from 'next';
import { AskBox } from '@/components/ask/ask-box';
import { SiteFooter } from '@/components/site/footer';
import { Shell } from '@/components/site/shell';
import { askCopy as t } from '@/i18n/th-ask';
import { currentUser } from '@/lib/me';
import { isPreview } from '@/lib/site-mode';
import { quota } from './actions';

export const metadata: Metadata = { title: t.title };
export const dynamic = 'force-dynamic';

/**
 * /ai (AskDeskHome · AskDeskHomePad · AskDeskChat · AskDeskSources · AskDeskQuota · RefuseDesktop · AskMobile* ·
 * OnlineAskQuota · OnlineRefuse). Full-screen app: no site footer under it (the quota and "no evidence" pages
 * bring it themselves). Questions are not stored for anyone yet, so the history column (AskDeskHistory) is hidden.
 */
export default async function Ai({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').slice(0, 500);
  const user = await currentUser();
  const member = !!user;
  const { left, limit } = await quota(member);
  return (
    <Shell
      next="/ai"
      fab={false}
      footer={false}
      back={{ href: '/', title: t.title }}
      className="flex flex-col"
    >
      <AskBox
        initial={{ q, result: null, left, limit, member }}
        canSignIn={!isPreview()}
        name={user?.displayName}
        footer={<SiteFooter />}
      />
    </Shell>
  );
}
