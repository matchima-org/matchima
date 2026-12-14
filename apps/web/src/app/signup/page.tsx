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
      <div className="mx-auto my-0 flex w-full max-w-[560px] flex-col gap-5 px-5 py-12 md:my-16 md:rounded-[24px] md:border md:border-line md:bg-surface md:p-9">
        <h1 className="text-[28px] leading-[1.35] md:text-[32px]">{t.title}</h1>
        <p className="text-ink-muted">{t.sub}</p>
        <SignupForm href={lineLoginHref(`/welcome?consent=${CONSENT_VERSION}`)} />
        <p className="rounded-md bg-sand p-3 text-[14px] text-ink-muted">{t.own}</p>
        <p className="text-[14px]">
          {t.have}{' '}
          <Link href="/login" className="font-semibold underline">
            {t.login}
          </Link>
        </p>
      </div>
    </Shell>
  );
}
