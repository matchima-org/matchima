'use client';
import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { sendSupportSlip, type SupportState } from '@/app/support/actions';
import { supportCopy as t } from '@/i18n/th-support';
import { baht } from '@/lib/format';
import { FOUNDATION_ACCOUNT, SUPPORT_AMOUNTS } from '@/lib/support-account';
import { IconCheck } from '../ui/icons';

const box = 'flex flex-col gap-[14px] rounded-[18px] border border-line bg-surface p-6';
const h2 = 'font-serif text-[20px] font-semibold leading-[1.4]';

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
        className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 text-center md:gap-[14px] md:rounded-[18px] md:border md:border-line md:bg-surface md:p-8 lg:col-span-2"
      >
        <span
          aria-hidden="true"
          className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-bodhi text-surface"
        >
          <IconCheck size={36} />
        </span>
        <div className="flex flex-col gap-4 md:gap-0">
          <h2 className="text-[26px] font-semibold leading-[1.35] md:text-[28px]">
            {t.done.title}
          </h2>
          <p className="text-ink-muted">{t.done.body}</p>
        </div>
        {/* on a phone the three rows are the card; from 768px the whole receipt is one */}
        <dl className="flex w-full flex-col gap-[14px] text-left max-md:rounded-[18px] max-md:border max-md:border-line max-md:bg-surface max-md:p-[18px]">
          {(
            [
              [t.done.to, FOUNDATION_ACCOUNT.name],
              [t.done.amount, `${baht(s.amountSatang)} บาท`],
              [t.done.status, t.done.waiting],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex flex-col border-b border-line py-3">
              <dt className="text-[15px] font-bold">{k}</dt>
              <dd className="text-[14px] text-ink-muted">{v}</dd>
            </div>
          ))}
        </dl>
        <Link
          href="/"
          className="flex min-h-[48px] w-full items-center justify-center rounded-full bg-kasaya-deep px-[22px] text-[16px] font-semibold text-surface no-underline hover:text-surface md:mt-[6px]"
        >
          {t.done.home}
        </Link>
      </section>
    );
  return (
    <form action={action} className="flex flex-col gap-4">
      <section className={box}>
        <h2 className={h2}>{t.step1}</h2>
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
        <h2 className={h2}>{t.step2}</h2>
        <div className="flex flex-wrap items-center gap-5">
          {/* The foundation's QR goes here when it gives its account (MO-8-3); nothing is drawn as a fake code */}
          <div
            data-testid="support-qr"
            className="flex h-[200px] w-[200px] flex-none items-center justify-center rounded-[12px] border border-line bg-ground p-3 text-center text-[14px] text-ink-muted"
          >
            {t.qr}
          </div>
          <dl className="grid grid-cols-1 gap-y-1 text-[15px]">
            <dt className="text-[13px] text-ink-muted">{t.accName}</dt>
            <dd className="font-bold">{FOUNDATION_ACCOUNT.name}</dd>
            <dt className="text-[13px] text-ink-muted">{t.accBank}</dt>
            <dd className="font-bold">
              {FOUNDATION_ACCOUNT.bank} · {FOUNDATION_ACCOUNT.number}
            </dd>
          </dl>
        </div>
        <p className="rounded-[12px] bg-sand px-[14px] py-3 text-[14px]">{t.noCard}</p>
      </section>
      <section className={box}>
        <h2 className={h2}>{t.step3}</h2>
        {signedIn ? (
          <label className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[14px] border-2 border-dashed border-border p-4 text-center text-[15px] text-ink-muted focus-within:outline focus-within:outline-[3px] focus-within:outline-ink">
            <span>{t.pick}</span>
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
        {signedIn && <p className="text-[13px] text-ink-muted">{t.pickHint}</p>}
        {signedIn && (
          <label className="flex min-h-touch items-start gap-3 text-[15px]">
            <input
              type="checkbox"
              name="receipt"
              className="mt-[2px] h-[22px] w-[22px] flex-none accent-kasaya-deep"
            />
            <span>
              {t.receipt} {t.receiptTerms}
            </span>
          </label>
        )}
        {s && !s.ok && (
          <p role="alert" className="rounded-md border border-alert bg-surface p-3 text-alert">
            {t.errors[s.error]}
          </p>
        )}
        {signedIn && (
          <button
            disabled={pending}
            className="min-h-[48px] rounded-full bg-kasaya-deep px-[22px] text-[16px] font-semibold text-surface disabled:opacity-60"
          >
            {pending ? t.sending : t.send}
          </button>
        )}
      </section>
    </form>
  );
}
