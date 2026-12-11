import Link from 'next/link';
import { th } from '@/i18n/th';
import { csrfToken } from '@/lib/csrf';
import { LINE_OA_URL } from '@/lib/env';
import { currentUser } from '@/lib/me';
import { Lockup } from '../ui/logo';

/** Desktop: logo + top menu + login. Mobile: logo + login (navigation is the bottom tab bar). */
export async function SiteHeader({ next = '/' }: { next?: string }) {
  const me = await currentUser();
  const csrf = me ? await csrfToken() : '';
  const login = `/login?next=${encodeURIComponent(next)}`;
  return (
    <header className="border-b border-line bg-surface lg:bg-ground">
      <div className="mx-auto flex h-[60px] max-w-content items-center gap-6 px-4 lg:h-auto lg:px-6 lg:py-[14px]">
        <Link href="/" className="no-underline">
          <span className="lg:hidden">
            <Lockup compact />
          </span>
          <span className="hidden lg:inline">
            <Lockup />
          </span>
        </Link>
        <nav aria-label="เมนูหลัก" className="ml-auto hidden gap-6 text-[15px] lg:flex">
          <Link href="/giving/needs" className="text-ink no-underline hover:underline">
            {th.nav.needs}
          </Link>
          <Link href="/giving/temples" className="text-ink no-underline hover:underline">
            {th.nav.temples}
          </Link>
          <Link href="/giving/transparency" className="text-ink no-underline hover:underline">
            {th.nav.about}
          </Link>
          <a href={LINE_OA_URL} className="text-ink no-underline hover:underline">
            {th.nav.forTemples}
          </a>
        </nav>
        <div className="ml-auto lg:ml-0">
          {me ? (
            <div className="flex items-center gap-3">
              <Link
                href="/me/giving"
                className="hidden min-h-touch items-center text-[15px] font-semibold text-ink no-underline lg:inline-flex"
              >
                {me.displayName}
              </Link>
              <form action="/auth/logout" method="post">
                <input type="hidden" name="csrf" value={csrf} />
                <button className="inline-flex min-h-touch items-center rounded-md border border-border bg-surface px-4 text-[14px] font-semibold text-ink lg:px-[18px] lg:text-[15px]">
                  {th.nav.logout}
                </button>
              </form>
            </div>
          ) : (
            <Link
              href={login}
              className="inline-flex min-h-touch items-center rounded-md border border-border bg-surface px-[18px] text-[14px] font-semibold text-ink no-underline hover:text-ink lg:text-[15px]"
            >
              <span className="lg:hidden">{th.nav.loginShort}</span>
              <span className="hidden lg:inline">{th.nav.login}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
