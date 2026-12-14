import type { Metadata } from 'next';
import { LiffFrame, Notice } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { RolePicker } from '@/components/liff/role-picker';
import { Mark } from '@/components/ui/logo';
import { th } from '@/i18n/th';
import { liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.roleTitle };
export const dynamic = 'force-dynamic';

/** UI-L0-Role. */
export default async function RolePage() {
  const me = await liffUser();
  const t = th.liff;
  return (
    <LiffFrame className="gap-6 pt-0">
      <div className="-mx-4 flex min-h-[250px] flex-col items-center justify-center gap-3 bg-maroon-deep px-6 text-center">
        <Mark size={92} />
        <b className="font-serif text-[24px] text-brand-cream">{t.welcome}</b>
        <span className="text-[14px] text-brand-cream/85">{t.tagline}</span>
      </div>
      <h1 className="text-[24px]">{t.roleTitle}</h1>
      {me ? <RolePicker /> : <LiffLogin />}
      <Notice>{t.roleNote}</Notice>
      <span className="text-center text-[13px] text-ink-muted">{t.roleChange}</span>
    </LiffFrame>
  );
}
