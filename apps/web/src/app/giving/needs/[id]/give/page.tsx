import { type NeedCardView } from '@matchima/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GiveFlow } from '@/components/need/give-flow';
import { GivingNav } from '@/components/giving/giving-nav';
import { Shell } from '@/components/site/shell';
import { th } from '@/i18n/th';
import { apiByIdOrNull } from '@/lib/api';
import { currentUser } from '@/lib/me';

export const metadata: Metadata = { title: th.give.title, robots: { index: false } };
export const dynamic = 'force-dynamic';

/** UI-Mobile-Give (< 1024px, single column) · MC-Give (≥ 1024px, summary left, steps right). */
export default async function GivePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ amount?: string }>;
}) {
  const { id } = await params;
  const { amount } = await searchParams;
  const [need, me] = await Promise.all([
    apiByIdOrNull<NeedCardView>(`/needs/${encodeURIComponent(id)}`, { revalidate: 0 }),
    currentUser(),
  ]);
  if (!need) notFound();
  const initial = Number(amount);
  return (
    <Shell
      sub={<GivingNav hideOnMobile />}
      back={{ href: `/giving/needs/${id}`, title: th.give.title }}
      next={`/giving/needs/${id}/give`}
    >
      {need.status === 'OPEN' && !need.paused && need.type !== 'SERVICE' ? (
        <GiveFlow
          need={need}
          signedIn={!!me}
          initialAmount={Number.isSafeInteger(initial) && initial > 0 ? initial : undefined}
        />
      ) : (
        <p className="mx-auto my-8 max-w-[560px] rounded-lg border border-line bg-surface p-6 text-center">
          {th.give.closed}
        </p>
      )}
    </Shell>
  );
}
