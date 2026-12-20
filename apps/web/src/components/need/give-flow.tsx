'use client';
import { TAX_BADGE, remainingSatang, type GiveIntent, type NeedCardView } from '@matchima/shared';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { baht } from '@/lib/format';
import { IconUpload } from '../ui/icons';
import { ProgressBar } from '../ui/progress';
import { AmountPicker } from './amount-picker';

type Result = { id: string; status: 'CONFIRMED' | 'NEEDS_REVIEW'; issues: string[] };

/**
 * UI-Mobile-Give / MC-Give: 1 amount → 2 transfer (receiver QR, direct to the temple/foundation account — C5) → 3 slip.
 * The QR (a read-only intent, nothing is recorded) is fetched for the chosen amount a moment after it settles, so
 * the transfer card shows at once as the boards do; the donor pays from their own bank app.
 */
export function GiveFlow({
  need,
  signedIn,
  initialAmount,
}: {
  need: NeedCardView;
  signedIn: boolean;
  initialAmount?: number;
}) {
  const remaining = remainingSatang(need.raisedSatang, need.targetSatang);
  const [amount, setAmount] = useState<number | null>(
    initialAmount && initialAmount <= remaining ? initialAmount : Math.min(30_000, remaining),
  );
  const [intent, setIntent] = useState<GiveIntent | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [qrBusy, setQrBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const step = result ? 3 : intent ? 2 : 1;

  const req = useRef(0);
  useEffect(() => {
    setIntent(null);
    setQr(null);
    setError(null);
    if (!amount) return;
    const t = setTimeout(() => void showQr(amount), 450);
    return () => {
      clearTimeout(t);
      req.current += 1;
    };
    // showQr only reads the chosen amount and the need id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amount]);

  async function showQr(chosen: number) {
    const mine = ++req.current;
    setQrBusy(true);
    try {
      const gi = await bff<GiveIntent>(`/needs/${need.id}/give`, {
        json: { amountSatang: chosen },
      });
      const img = gi.qrPayload
        ? await QRCode.toDataURL(gi.qrPayload, {
            margin: 1,
            width: 440,
            errorCorrectionLevel: 'M',
          })
        : null;
      if (mine !== req.current) return;
      setIntent(gi);
      setQr(img);
    } catch (e) {
      if (mine === req.current) setError(e instanceof BffError ? e.message : th.errors.generic);
    } finally {
      if (mine === req.current) setQrBusy(false);
    }
  }

  async function send() {
    if (!file || !amount) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set('amountSatang', String(amount));
    form.set('anonymous', String(anonymous));
    form.set('file', file);
    try {
      setResult(await bff<Result>(`/needs/${need.id}/slips`, { form }));
    } catch (e) {
      setError(
        e instanceof BffError
          ? e.status === 429
            ? th.errors.tooMany
            : e.message
          : th.errors.generic,
      );
    } finally {
      setBusy(false);
    }
  }

  const toFoundation = (intent?.receiver.type ?? need.receiverType) === 'FOUNDATION';
  const loginHref = `/login?next=${encodeURIComponent(`/giving/needs/${need.id}/give${amount ? `?amount=${amount}` : ''}`)}`;
  const ready = !!intent;
  const card = 'rounded-[18px] border-line bg-surface lg:border lg:p-6';
  // Boards: serif 20px/600 with "1." numerals from lg; plain bold 17px sans below.
  const h2 = 'font-sans text-[17px] font-bold lg:font-serif lg:text-[20px] lg:font-semibold';

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-5 px-4 py-5 lg:mx-auto lg:grid lg:w-full lg:max-w-[1200px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-8 lg:px-6 lg:pb-14 lg:pt-8">
        <ol
          aria-label="ขั้นตอน"
          className="grid grid-cols-3 gap-2 text-[13px] lg:order-first lg:col-span-2 lg:flex lg:gap-7 lg:text-[15px]"
        >
          {th.give.steps.map((s, i) => (
            <li
              key={s}
              aria-current={step === i + 1 ? 'step' : undefined}
              className={cn(
                'border-t-4 pt-[6px] lg:flex lg:items-center lg:gap-2 lg:border-0 lg:pt-0',
                step > i ? 'border-kasaya-deep font-semibold' : 'border-line text-ink-muted',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'hidden h-7 w-7 items-center justify-center rounded-full text-[14px] lg:inline-flex',
                  step > i
                    ? 'bg-kasaya-deep text-surface shadow-[inset_0_0_0_1.5px_var(--kasaya-deep)]'
                    : 'bg-surface text-ink-muted shadow-[inset_0_0_0_1.5px_var(--line)]',
                )}
              >
                {i + 1}
              </span>
              <span className="lg:hidden">{i + 1} </span>
              {s}
            </li>
          ))}
        </ol>
        <aside className="order-first flex items-center gap-3 rounded-[16px] border border-line bg-surface p-[14px] lg:order-none lg:flex-col lg:items-stretch lg:gap-[14px] lg:rounded-[18px] lg:p-6">
          <Link
            href={`/giving/needs/${need.id}`}
            className="hidden text-[15px] font-semibold lg:block"
          >
            ‹ {th.give.backToNeed}
          </Link>
          <div
            className="h-14 w-14 shrink-0 rounded-[10px] bg-sand-deep lg:hidden"
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-col text-[14px]">
            <b className="text-[15px] lg:font-serif lg:text-[22px] lg:font-semibold">
              {need.title}
            </b>
            <span className="text-ink-muted lg:text-[16px]">
              {need.templeName} · {th.card.remaining(baht(remaining))}
            </span>
          </div>
          <div className="hidden lg:flex lg:flex-col lg:gap-[14px]">
            <ProgressBar
              raised={need.raisedSatang}
              target={need.targetSatang}
              size="lg"
              tone="green"
            />
            <p className="rounded-[12px] bg-sand px-[14px] py-3 text-[14px]">
              {th.give.directNote(need.receiverType === 'FOUNDATION')}
            </p>
            <p className="text-[14px] text-ink-muted">{th.give.eDonationNote}</p>
          </div>
        </aside>
        <div className="flex flex-col gap-5 lg:gap-4">
          {result ? (
            <section
              aria-live="polite"
              className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 text-center"
            >
              <b className="text-[18px]">
                {result.status === 'CONFIRMED' ? th.give.confirmed : th.give.review}
              </b>
              <Link
                href="/me/giving"
                className="flex min-h-control items-center justify-center rounded-md border border-border font-semibold text-ink no-underline"
              >
                {th.give.toMine}
              </Link>
            </section>
          ) : (
            <>
              {/* 1 · amount (no card chrome below lg, as the mobile board) */}
              <div
                className={cn(
                  'flex flex-col gap-[10px] lg:gap-[14px]',
                  card,
                  'max-lg:border-0 max-lg:bg-transparent',
                )}
              >
                <h2 className={h2}>
                  <span className="hidden lg:inline">1. </span>
                  {th.give.amount}
                </h2>
                <AmountPicker
                  needId={need.id}
                  remaining={remaining}
                  initial={amount ?? undefined}
                  withRest
                  revealCustom
                  onChange={setAmount}
                />
                <label className="flex min-h-touch items-center gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    checked={anonymous}
                    onChange={(e) => setAnonymous(e.target.checked)}
                    className="h-[22px] w-[22px] accent-kasaya-deep"
                  />
                  {th.give.anonymous}
                </label>
              </div>

              {/* 2 · transfer: maroon card below lg (shown once the QR is ready), white card from lg (always) */}
              <section
                aria-labelledby="give-transfer"
                aria-busy={qrBusy}
                className={cn(
                  'flex-col items-center gap-[14px] rounded-[20px] bg-brand-maroon px-5 py-6 text-center text-brand-cream',
                  'lg:flex lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-5 lg:rounded-[18px] lg:border lg:border-line lg:bg-surface lg:p-6 lg:text-left lg:text-ink',
                  ready ? 'flex' : 'max-lg:hidden',
                )}
              >
                <h2 id="give-transfer" className={cn(h2, 'hidden lg:block lg:w-full')}>
                  2. {th.give.transferTitle(toFoundation)}
                </h2>
                <span className="text-[13px] opacity-90 lg:hidden">
                  {th.give.direct(toFoundation)}
                </span>
                {qr ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data: URL generated in the browser
                  <img
                    src={qr}
                    alt={th.give.qrAlt(intent?.receiver.accountName ?? '')}
                    width={220}
                    height={220}
                    className="rounded-[12px] bg-surface p-2 lg:h-[200px] lg:w-[200px] lg:ring-1 lg:ring-line"
                  />
                ) : (
                  <div className="flex h-[220px] w-[220px] items-center justify-center rounded-[12px] bg-surface p-4 text-[13px] text-ink-muted lg:h-[200px] lg:w-[200px] lg:ring-1 lg:ring-line">
                    {ready ? th.give.noQr : th.give.qrWaiting}
                  </div>
                )}
                <div className="flex min-w-0 flex-col gap-3 lg:items-start lg:gap-1 lg:text-[15px]">
                  <span className="hidden text-[13px] text-ink-muted lg:block">
                    {th.give.qrLabel(toFoundation, !!intent?.taxDeductible)}
                  </span>
                  <div className="flex flex-col lg:gap-1">
                    <b className="text-[18px] text-ground lg:text-[15px] lg:text-ink">
                      {intent?.receiver.accountName ?? '–'}
                    </b>
                    <span className="hidden text-[13px] text-ink-muted lg:block">
                      {th.give.bankAmount}
                    </span>
                    <span className="text-[14px] lg:text-[15px] lg:font-bold">
                      {intent
                        ? `${intent.receiver.bankName} · ${baht(intent.amountSatang)} บาท`
                        : '–'}
                    </span>
                    {intent && (
                      <span className="text-[14px] lg:text-[13px] lg:text-ink-muted">
                        {th.give.account} {intent.receiver.accountNumber}
                      </span>
                    )}
                  </div>
                  {qr && (
                    <a
                      href={qr}
                      download={`matchima-qr-${need.id}.png`}
                      className="inline-flex min-h-touch items-center rounded-[10px] border border-brand-cream px-[18px] text-[14px] font-semibold text-brand-cream no-underline hover:text-brand-cream lg:rounded-full lg:border-[1.5px] lg:border-line lg:px-[22px] lg:text-[16px] lg:text-ink lg:hover:text-ink"
                    >
                      {th.give.saveQr}
                    </a>
                  )}
                </div>
              </section>
              {intent?.taxDeductible && (
                <div className="rounded-[12px] border border-line bg-surface px-[14px] py-3 text-[14px] lg:hidden">
                  <b className="text-bodhi">{TAX_BADGE}</b> · {th.give.taxNote}
                </div>
              )}
              {intent?.taxDeductible && (
                <p className="hidden text-[14px] lg:block">
                  <b className="text-bodhi">{TAX_BADGE}</b> · {th.give.taxNote}
                </p>
              )}

              {/* 3 · slip */}
              <div
                className={cn(
                  'flex flex-col gap-[10px] lg:gap-[14px]',
                  card,
                  'max-lg:border-0 max-lg:bg-transparent',
                  ready ? '' : 'max-lg:hidden',
                )}
              >
                <h2 className={h2}>
                  <span className="hidden lg:inline">3. </span>
                  {th.give.slip}
                </h2>
                {signedIn ? (
                  <>
                    <label
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const f = e.dataTransfer.files?.[0];
                        if (ready && f && /^image\/(jpeg|png|webp)$/.test(f.type)) setFile(f);
                      }}
                      className={cn(
                        'flex min-h-[120px] flex-col items-center justify-center gap-[6px] rounded-[16px] border-2 border-dashed border-border bg-surface p-4 text-center text-[15px] focus-within:outline focus-within:outline-[3px] focus-within:outline-ink lg:min-h-[110px] lg:rounded-[14px] lg:bg-transparent lg:text-ink-muted',
                        ready ? 'cursor-pointer' : 'pointer-events-none opacity-60',
                      )}
                    >
                      <IconUpload className="lg:hidden" />
                      <span className="font-semibold lg:font-normal">
                        {file ? (
                          th.give.picked(file.name)
                        ) : (
                          <>
                            <span className="lg:hidden">{th.give.pick}</span>
                            <span className="hidden lg:inline">{th.give.drop}</span>
                          </>
                        )}
                      </span>
                      <span className="text-[13px] text-ink-muted lg:hidden">
                        {th.give.pickHint}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={!ready}
                        className="sr-only"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <span className="hidden text-[14px] text-ink-muted lg:block">
                      {th.give.pickHintLong}
                    </span>
                    <button
                      type="button"
                      disabled={!ready || !file || busy}
                      onClick={send}
                      className="hidden min-h-[48px] w-full items-center justify-center rounded-full bg-kasaya-deep text-[16px] font-semibold text-surface disabled:bg-line disabled:text-ink-muted lg:flex"
                    >
                      {busy ? th.give.sending : th.give.send}
                    </button>
                  </>
                ) : (
                  <Link
                    href={loginHref}
                    className="flex min-h-control items-center justify-center rounded-md border border-border bg-surface font-semibold text-ink no-underline"
                  >
                    {th.give.loginToSend}
                  </Link>
                )}
              </div>
              {error && (
                <p
                  role="alert"
                  className="rounded-md border border-alert bg-surface p-3 text-[15px] text-alert"
                >
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {intent && signedIn && !result && (
        <div className="sticky bottom-0 border-t border-line bg-surface px-4 pb-5 pt-3 lg:hidden">
          <button
            type="button"
            disabled={!file || busy}
            onClick={send}
            className="flex min-h-[52px] w-full items-center justify-center rounded-[10px] bg-kasaya-deep text-[17px] font-semibold text-surface disabled:bg-line disabled:text-ink-muted"
          >
            {busy ? th.give.sending : th.give.send}
          </button>
        </div>
      )}
    </div>
  );
}
