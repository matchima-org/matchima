import type { Metadata } from 'next';
import { LiffFrame } from '@/components/liff/frame';
import { LiffLogin } from '@/components/liff/liff-login';
import { RegisterForm } from '@/components/liff/register-form';
import { th } from '@/i18n/th';
import { liffUser } from '@/lib/liff';

export const metadata: Metadata = { title: th.liff.register.title };
export const dynamic = 'force-dynamic';

/** UI-T0-Onboard. */
export default async function RegisterPage() {
  const me = await liffUser();
  return (
    <LiffFrame title={th.liff.register.title} back="/liff/verify" className="pt-5">
      {me ? <RegisterForm /> : <LiffLogin />}
    </LiffFrame>
  );
}
