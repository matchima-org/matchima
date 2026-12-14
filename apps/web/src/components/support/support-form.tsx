'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { sendSupportSlip, type SupportState } from '@/app/support/actions';
import { supportCopy as t } from '@/i18n/th-support';
import { baht } from '@/lib/format';
import { FOUNDATION_ACCOUNT } from '@/lib/support-account';
import { IconCheck, IconUpload } from '../ui/icons';

const box = 'flex flex-col gap-3 rounded-lg border border-line bg-surface p-5';

/** MC-Support: amount → transfer to the foundation (blank account) → slip; then MC-Support-Done. */
export function SupportForm({ signedIn }: { signedIn: boolean }) {
  const [s, action, pending] = useActionState<SupportState, FormData>(sendSupportSlip, null);
  if (s?.ok)
    return (
      <section
        role="status"
        data-testid="support-done"
        className={`${box} mx-auto w-full max-w-[560px] items-center p-8 text-center lg:col-span-2`}
      >
        <span
          aria-hidden="true"
          className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-bodhi text-surface"
        >
          <IconCheck size={36} />
        </span>
        <h2 className="text-[28px]">{t.done.title}</h2>
        <p>{t.done.body}</p>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-left">
          <dt className="text-ink-muted">{t.done.to}</dt>
          <dd>{FOUNDATION_ACCOUNT.name}</dd>
          <dt className="text-ink-muted">{t.done.amount}</dt>
          <dd>{baht(s.amountSatang)} บาท</dd>
          <dt className="text-ink-muted">{t.done.status}</dt>
          <dd>{t.done.waiting}</dd>
        </dl>
        <Link href="/" className="font-semibold underline">
          {t.done.home}
        </Link>
      </section>
    );
  return (
    <form action={action} className="flex flex-col gap-5">
      <section className={box}>
        <h2 className="font-sans text-[18px] font-semibold">{t.step1}</h2>
        <label className="flex flex-col gap-1 font-semibold">
          {t.amount}
          <input
            name="amount"
            inputMode="decimal"
            required
            pattern="[0-9,]+(\.[0-9]{1,2})?"
            className="min-h-control rounded-md border border-border bg-surface px-3 font-normal"
          />
        </label>
      </section>
      <section className={box}>
        <h2 className="font-sans text-[18px] font-semibold">{t.step2}</h2>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[max-content_1fr]">
          <dt className="text-ink-muted">{t.accName}</dt>
          <dd className="font-semibold">{FOUNDATION_ACCOUNT.name}</dd>
          <dt className="text-ink-muted">{t.accBank}</dt>
          <dd className="font-semibold">
            {FOUNDATION_ACCOUNT.bank} · {FOUNDATION_ACCOUNT.number}
          </dd>
        </dl>
        <p className="text-[14px] text-ink-muted">{t.noCard}</p>
      </section>
      <section className={box}>
        <h2 className="font-sans text-[18px] font-semibold">{t.step3}</h2>
        {signedIn ? (
          <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border p-4 text-center focus-within:outline focus-within:outline-[3px] focus-within:outline-ink">
            <IconUpload />
            <span className="font-semibold">{t.pick}</span>
            <span className="text-[13px] text-ink-muted">{t.pickHint}</span>
            <input
              type="file"
              name="file"
              required
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
            />
          </label>
        ) : (
          <Link
            href="/login?next=%2Fsupport"
            className="flex min-h-control items-center justify-center rounded-md border border-border font-semibold text-ink no-underline hover:text-ink"
          >
            {t.login}
          </Link>
        )}
      </section>
      {s && !s.ok && (
        <p role="alert" className="rounded-md border border-alert bg-surface p-3 text-alert">
          {t.errors[s.error]}
        </p>
      )}
      {signedIn && (
        <button
          disabled={pending}
          className="min-h-[52px] rounded-full bg-kasaya-deep font-semibold text-surface disabled:opacity-60"
        >
          {pending ? t.sending : t.send}
        </button>
      )}
      <p className="text-[13px] text-ink-muted">{t.tax}</p>
    </form>
  );
}
