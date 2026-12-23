import type { Metadata } from 'next';
import { LiffFrame, Notice } from '@/components/liff/frame';
import { HeroMark } from '@/components/liff/icons';
import { LiffLogin } from '@/components/liff/liff-login';
import { RolePicker } from '@/components/liff/role-picker';
import { th } from '@/i18n/th';
import { liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.roleTitle };
export const dynamic = 'force-dynamic';

/** UI-L0-Role. */
export default async function RolePage() {
  const me = await liffUser();
  const t = th.liff;
  const [before, bold, after] = t.roleNote;
  return (
    <LiffFrame className="gap-0 p-0">
      <div className="flex flex-col items-center gap-[10px] bg-brand-maroon px-6 pb-8 pt-10 text-center">
        <HeroMark />
        <b className="font-serif text-[24px] font-semibold text-ground">{t.welcome}</b>
        <span className="text-[14px] text-brand-cream">{t.tagline}</span>
      </div>
      <div className="flex flex-col gap-[14px] px-4 py-6">
        <h1 className="text-[22px] font-semibold">{t.roleTitle}</h1>
        {me ? <RolePicker /> : <LiffLogin />}
        <Notice>
          {before}
          <b>{bold}</b>
          {after}
        </Notice>
        <span className="text-center text-[13px] text-ink-muted">{t.roleChange}</span>
      </div>
    </LiffFrame>
  );
}
