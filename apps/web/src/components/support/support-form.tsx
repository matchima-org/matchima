'use client';
import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { sendSupportSlip, type SupportState } from '@/app/support/actions';
import { supportCopy as t } from '@/i18n/th-support';
import { baht } from '@/lib/format';
import { FOUNDATION_ACCOUNT, SUPPORT_AMOUNTS } from '@/lib/support-account';
import { IconCheck, IconUpload } from '../ui/icons';

const box = 'flex flex-col gap-3 rounded-lg border border-line bg-surface p-5';

/** MC-Support: amount → transfer to the foundation (blank account) → slip; then MC-Support-Done. */
export function SupportForm({ signedIn }: { signedIn: boolean }) {
  const [s, action, pending] = useActionState<SupportState, FormData>(sendSupportSlip, null);
  const [amount, setAmount] = useState('');
  const amountRef = useRef<HTMLInputElement>(null);
  const chip =
    'min-h-touch rounded-full border px-5 font-semibold transition-colors aria-pressed:border-kasaya-deep aria-pressed:bg-kasaya-deep aria-pressed:text-surface';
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
        {SUPPORT_AMOUNTS.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {SUPPORT_AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={amount === String(a)}
                onClick={() => setAmount(String(a))}
                className={`${chip} border-line bg-surface`}
              >
                {a.toLocaleString('th-TH')}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setAmount('');
                amountRef.current?.focus();
              }}
              className={`${chip} border-line bg-surface`}
            >
              {t.custom}
            </button>
          </div>
        )}
        <label className="flex flex-col gap-1 font-semibold">
          {t.amount}
          <input
            ref={amountRef}
            name="amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            required
            pattern="[0-9,]+(\.[0-9]{1,2})?"
            className="min-h-control rounded-md border border-border bg-surface px-3 font-normal"
          />
        </label>
      </section>
      <section className={box}>
        <h2 className="font-sans text-[18px] font-semibold">{t.step2}</h2>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {/* The foundation's QR goes here when it gives its account (MO-8-3); nothing is drawn as a fake code */}
          <div
            data-testid="support-qr"
            className="flex h-[180px] w-[180px] flex-none items-center justify-center rounded-md border border-line bg-ground p-3 text-center text-[14px] text-ink-muted"
          >
            {t.qr}
          </div>
          <dl className="grid grid-cols-1 gap-y-1">
            <dt className="text-[13px] text-ink-muted">{t.accName}</dt>
            <dd className="font-semibold">{FOUNDATION_ACCOUNT.name}</dd>
            <dt className="text-[13px] text-ink-muted">{t.accBank}</dt>
            <dd className="font-semibold">
              {FOUNDATION_ACCOUNT.bank} · {FOUNDATION_ACCOUNT.number}
            </dd>
          </dl>
        </div>
        <p className="rounded-md bg-sand p-3 text-[14px]">{t.noCard}</p>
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
        {signedIn && (
          <label className="flex items-start gap-3 text-[15px]">
            <input
              type="checkbox"
              name="receipt"
              className="mt-1 h-5 w-5 flex-none accent-kasaya-deep"
            />
            <span>
              {t.receipt} {t.receiptTerms}
            </span>
          </label>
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
      {!signedIn && <p className="text-[13px] text-ink-muted">{t.tax}</p>}
    </form>
  );
}
