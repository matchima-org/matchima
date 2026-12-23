import { CONSENT_VERSION } from '@matchima/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SignupForm } from '@/components/account/signup-form';
import { Shell } from '@/components/site/shell';
import { account } from '@/i18n/th-account';
import { lineLoginHref } from '@/lib/login-url';

const t = account.signup;
export const metadata: Metadata = { title: t.title, robots: { index: false } };

/** /signup (boards MC-Signup · MC-Signup-M). */
export default function Signup() {
  return (
    <Shell next="/signup">
      <div className="mx-auto my-0 flex w-full max-w-[520px] flex-col gap-[14px] px-4 py-8 md:my-14 md:rounded-[18px] md:border md:border-line md:bg-surface md:p-8">
        <h1 className="text-[26px] font-semibold leading-[1.35] md:text-[30px]">{t.title}</h1>
        <p className="text-[15px] text-ink-muted">{t.sub}</p>
        <SignupForm href={lineLoginHref(`/welcome?consent=${CONSENT_VERSION}`)} />
        <p className="rounded-[12px] bg-sand px-[14px] py-3 text-[14px]">{t.own}</p>
        <p className="text-[14px] text-ink-muted">
          {t.have}{' '}
          <Link href="/login" className="text-[15px] font-semibold underline">
            {t.login}
          </Link>
        </p>
      </div>
    </Shell>
  );
}
