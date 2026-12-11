'use client';
import Link from 'next/link';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff } from '@/lib/bff-client';
import { IconBell } from '../ui/icons';

/** "ติดตามวัดนี้ทาง LINE": donors get the temple's proof reports on LINE. Sign-in required. */
export function FollowButton({
  templeId,
  signedIn,
  following: initial,
}: {
  templeId: string;
  signedIn: boolean;
  following: boolean;
}) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);
  const cls =
    'inline-flex min-h-[52px] items-center gap-2 rounded-md bg-brand-cream px-[22px] text-[16px] font-semibold text-brand-maroon no-underline hover:text-brand-maroon disabled:opacity-70';
  if (!signedIn)
    return (
      <Link href={`/login?next=/giving/temples/${templeId}`} className={cls}>
        <IconBell />
        {th.temple.follow}
      </Link>
    );
  return (
    <button
      type="button"
      aria-pressed={following}
      disabled={busy}
      className={cls}
      onClick={async () => {
        setBusy(true);
        try {
          await bff(`/me/follows/${templeId}`, { method: following ? 'DELETE' : 'POST' });
          setFollowing(!following);
        } finally {
          setBusy(false);
        }
      }}
    >
      <IconBell />
      {following ? th.temple.following : th.temple.follow}
    </button>
  );
}
