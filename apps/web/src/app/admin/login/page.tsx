import type { Metadata } from 'next';
import { Lockup } from '@/components/ui/logo';
import { th } from '@/i18n/th';

export const metadata: Metadata = { title: th.admin.login.title };

/** Verifier sign-in (email + password + TOTP). */
export default async function AdminLogin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const t = th.admin.login;
  const input =
    'min-h-control rounded-md border border-border bg-surface px-3 text-[16px] font-normal';
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-[400px] flex-col justify-center gap-5 p-6"
    >
      <Lockup />
      <h1 className="text-[24px]">{t.title}</h1>
      {error && (
        <p role="alert" className="rounded-md border border-alert bg-surface p-3 text-alert">
          {error === 'rate' ? t.rate : t.error}
        </p>
      )}
      <form action="/auth/admin-login" method="post" className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-[14px] font-semibold">
          {t.email}
          <input name="email" type="email" autoComplete="username" required className={input} />
        </label>
        <label className="flex flex-col gap-1 text-[14px] font-semibold">
          {t.password}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1 text-[14px] font-semibold">
          {t.totp}
          <input
            name="totp"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            autoComplete="one-time-code"
            required
            className={input}
          />
        </label>
        <button className="min-h-[52px] rounded-md bg-kasaya-deep font-semibold text-surface">
          {t.submit}
        </button>
      </form>
    </main>
  );
}
