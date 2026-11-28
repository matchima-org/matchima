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
    <LiffFrame className="gap-6 pt-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <Mark size={56} />
        <b className="text-[18px]">{t.welcome}</b>
        <span className="text-[14px] text-ink-muted">{t.tagline}</span>
      </div>
      <h1 className="text-[24px]">{t.roleTitle}</h1>
      {me ? <RolePicker /> : <LiffLogin />}
      <Notice>{t.roleNote}</Notice>
      <span className="text-center text-[13px] text-ink-muted">{t.roleChange}</span>
    </LiffFrame>
  );
}
