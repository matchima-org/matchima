import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Shell } from '@/components/site/shell';
import { th } from '@/i18n/th';
import { FAKE_AUTH, LINE_OA_URL } from '@/lib/env';
import { safeNext } from '@/lib/safe-next';

export const metadata: Metadata = { title: th.login.title, robots: { index: false } };

/** Real sign-in is LINE Login inside LIFF (Phase 6). In fake mode this forwards to the dev user picker. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  if (FAKE_AUTH) redirect(`/dev/login?next=${encodeURIComponent(next)}`);
  return (
    <Shell narrow="liff">
      <div className="flex flex-col gap-4 p-6 text-center">
        <h1 className="text-[24px]">{th.login.title}</h1>
        <p className="text-ink-muted">{th.login.lineNote}</p>
        <a
          href={`/liff/login?next=${encodeURIComponent(next)}`}
          className="flex min-h-[52px] items-center justify-center rounded-md bg-kasaya-deep font-semibold text-surface no-underline hover:text-surface"
        >
          {th.login.line}
        </a>
        <a href={LINE_OA_URL} className="text-[14px]">
          LINE Official Account
        </a>
      </div>
    </Shell>
  );
}
