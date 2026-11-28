import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { th } from '@/i18n/th';
import { API_URL, FAKE_AUTH } from '@/lib/env';
import { safeNext } from '@/lib/safe-next';

export const metadata: Metadata = { title: th.login.devTitle, robots: { index: false } };
export const dynamic = 'force-dynamic';

type DevUser = { id: string; displayName: string; roles: string[]; temples: string[] };

/** Development only (NEXT_PUBLIC_AUTH_MODE=fake, never in production; the api also refuses). */
export default async function DevLogin({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  if (!FAKE_AUTH) notFound();
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const users = (await fetch(`${API_URL}/v1/auth/dev-users`, { cache: 'no-store' }).then((r) =>
    r.ok ? r.json() : [],
  )) as DevUser[];
  return (
    <main className="mx-auto flex max-w-liff flex-col gap-4 p-4">
      <h1 className="text-[24px]">{th.login.devTitle}</h1>
      <p className="rounded-md border border-alert bg-surface p-3 text-[14px] text-alert">
        {th.login.devNote}
      </p>
      {sp.error && (
        <p role="alert" className="text-alert">
          {th.login.error}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {users.map((u) => (
          <li key={u.id}>
            <form
              action="/auth/dev-login"
              method="post"
              className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3"
            >
              <input type="hidden" name="userId" value={u.id} />
              <input type="hidden" name="next" value={next} />
              <div className="flex min-w-0 flex-grow flex-col">
                <b>{u.displayName}</b>
                <span className="text-[13px] text-ink-muted">
                  {[u.roles.join(', '), ...u.temples].join(' · ')}
                </span>
              </div>
              <button className="min-h-touch rounded-md border border-border px-4 text-[14px] font-semibold">
                {th.login.as}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
