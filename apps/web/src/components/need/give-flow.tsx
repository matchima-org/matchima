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
import { AmountPicker } from './amount-picker';
import { ProgressBar } from '../ui/progress';

type Result = { id: string; status: 'CONFIRMED' | 'NEEDS_REVIEW'; issues: string[] };

/**
 * UI-Mobile-Give: 1 amount → 2 transfer (receiver QR, direct to the temple/foundation account — C5) → 3 slip.
 * The QR is fetched for the chosen amount; the donor pays from their own bank app.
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
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const qrSection = useRef<HTMLElement>(null);
  const step = result ? 3 : intent ? 2 : 1;

  useEffect(() => {
    setIntent(null);
    setQr(null);
  }, [amount]);

  async function showQr() {
    if (!amount) return;
    setBusy(true);
    setError(null);
    try {
      const gi = await bff<GiveIntent>(`/needs/${need.id}/give`, {
        json: { amountSatang: amount },
      });
      setIntent(gi);
      setQr(
        gi.qrPayload
          ? await QRCode.toDataURL(gi.qrPayload, {
              margin: 1,
              width: 440,
              errorCorrectionLevel: 'M',
            })
          : null,
      );
      requestAnimationFrame(() =>
        qrSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
    } finally {
      setBusy(false);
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

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-5 px-4 py-5 lg:mx-auto lg:grid lg:w-full lg:max-w-[1152px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-8 lg:px-6 lg:py-8">
        <ol
          aria-label="ขั้นตอน"
          className="grid grid-cols-3 gap-2 text-[13px] lg:order-first lg:col-span-2 lg:flex lg:gap-6 lg:text-[15px]"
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
                  'hidden h-7 w-7 items-center justify-center rounded-full border text-[13px] lg:inline-flex',
                  step > i ? 'border-kasaya-deep bg-kasaya-deep text-surface' : 'border-border',
                )}
              >
                {i + 1}
              </span>
              <span className="lg:hidden">{i + 1} </span>
              {s}
            </li>
          ))}
        </ol>
        <aside className="order-first flex items-center gap-3 rounded-lg border border-line bg-surface p-[14px] lg:order-none lg:flex-col lg:items-stretch lg:gap-4 lg:p-6">
          <Link
            href={`/giving/needs/${need.id}`}
            className="hidden text-[14px] font-semibold underline lg:block"
          >
            ‹ {th.give.backToNeed}
          </Link>
          <div
            className="h-14 w-14 shrink-0 rounded-md border border-line bg-ground lg:hidden"
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-col text-[14px]">
            <b className="text-[15px] lg:font-serif lg:text-[22px] lg:font-semibold">
              {need.title}
            </b>
            <span className="text-ink-muted lg:text-[15px]">
              {need.templeName} · {th.card.remaining(baht(remaining))}
            </span>
          </div>
          <div className="hidden lg:flex lg:flex-col lg:gap-4">
            <ProgressBar raised={need.raisedSatang} target={need.targetSatang} />
            <p className="rounded-md bg-sand p-3 text-[14px]">
              {th.give.directNote(need.receiverType === 'FOUNDATION')}
            </p>
            <p className="text-[13px] text-ink-muted">{th.give.eDonationNote}</p>
          </div>
        </aside>
        <div className="flex flex-col gap-5">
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
              <div className="flex flex-col gap-[10px] rounded-[20px] border border-line bg-surface p-5 lg:p-6">
                <h2 className="font-serif text-[20px] font-bold lg:text-[22px]">
                  ๑. {th.give.amount}
                </h2>
                <AmountPicker
                  needId={need.id}
                  remaining={remaining}
                  initial={amount ?? undefined}
                  withRest
                  onChange={setAmount}
                />
                <label className="flex min-h-touch items-center gap-[10px] text-[15px]">
                  <input
                    type="checkbox"
                    checked={anonymous}
                    onChange={(e) => setAnonymous(e.target.checked)}
                    className="h-[22px] w-[22px] accent-kasaya-deep"
                  />
                  {th.give.anonymous}
                </label>
                {!intent && (
                  <button
                    type="button"
                    disabled={!amount || busy}
                    onClick={showQr}
                    className="flex min-h-[52px] items-center justify-center rounded-md bg-kasaya-deep text-[17px] font-semibold text-surface disabled:bg-line disabled:text-ink-muted"
                  >
                    {th.give.showQr}
                  </button>
                )}
              </div>

              {intent && (
                <>
                  <section
                    ref={qrSection}
                    aria-labelledby="give-transfer"
                    className="flex flex-col items-center gap-[14px] rounded-[20px] bg-brand-maroon px-5 py-6 text-center text-brand-cream lg:grid lg:grid-cols-[200px_1fr] lg:items-center lg:gap-x-6 lg:p-6 lg:text-left"
                  >
                    <h2
                      id="give-transfer"
                      className="font-serif text-[20px] font-bold text-ground lg:col-span-2 lg:text-[22px]"
                    >
                      ๒. {th.give.transferTitle(toFoundation)}
                    </h2>
                    <span className="text-[13px] opacity-90 lg:col-span-2">
                      {th.give.direct(toFoundation)}
                    </span>
                    {qr ? (
                      // eslint-disable-next-line @next/next/no-img-element -- data: URL generated in the browser
                      <img
                        src={qr}
                        alt={th.give.qrAlt(intent.receiver.accountName)}
                        width={220}
                        height={220}
                        className="rounded-[12px] bg-surface p-2 lg:h-[200px] lg:w-[200px]"
                      />
                    ) : (
                      <div className="flex h-[220px] w-[220px] items-center justify-center rounded-[12px] bg-surface p-4 text-[13px] text-ink-muted lg:h-[200px] lg:w-[200px]">
                        {th.give.noQr}
                      </div>
                    )}
                    <div className="flex flex-col gap-3 lg:items-start">
                      <div className="flex flex-col">
                        <b className="text-[18px] text-ground">{intent.receiver.accountName}</b>
                        <span className="text-[14px]">
                          {intent.receiver.bankName} · {baht(intent.amountSatang)} บาท
                        </span>
                        <span className="text-[14px]">
                          {th.give.account} {intent.receiver.accountNumber}
                        </span>
                      </div>
                      {qr && (
                        <a
                          href={qr}
                          download={`matchima-qr-${need.id}.png`}
                          className="inline-flex min-h-touch items-center rounded-md border border-brand-cream px-[18px] text-[14px] font-semibold text-brand-cream no-underline hover:text-brand-cream"
                        >
                          {th.give.saveQr}
                        </a>
                      )}
                    </div>
                  </section>
                  {intent.taxDeductible && (
                    <div className="rounded-[12px] border border-line bg-surface px-[14px] py-3 text-[14px]">
                      <b className="text-kasaya-deep">{TAX_BADGE}</b> · {th.give.taxNote}
                    </div>
                  )}
                  <div className="flex flex-col gap-[10px] rounded-[20px] border border-line bg-surface p-5 lg:p-6">
                    <h2 className="font-serif text-[20px] font-bold lg:text-[22px]">
                      ๓. {th.give.slip}
                    </h2>
                    {signedIn ? (
                      <label
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const f = e.dataTransfer.files?.[0];
                          if (f && /^image\/(jpeg|png|webp)$/.test(f.type)) setFile(f);
                        }}
                        className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-[6px] rounded-lg border-2 border-dashed border-border bg-surface p-4 text-center text-[15px] focus-within:outline focus-within:outline-[3px] focus-within:outline-ink"
                      >
                        <IconUpload />
                        <span className="font-semibold">
                          {file ? (
                            th.give.picked(file.name)
                          ) : (
                            <>
                              <span className="lg:hidden">{th.give.pick}</span>
                              <span className="hidden lg:inline">{th.give.drop}</span>
                            </>
                          )}
                        </span>
                        <span className="text-[13px] text-ink-muted">{th.give.pickHint}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        />
                      </label>
                    ) : (
                      <Link
                        href={loginHref}
                        className="flex min-h-control items-center justify-center rounded-md border border-border bg-surface font-semibold text-ink no-underline"
                      >
                        {th.give.loginToSend}
                      </Link>
                    )}
                  </div>
                </>
              )}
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
        <div className="sticky bottom-0 border-t border-line bg-surface px-4 pb-5 pt-3 lg:static lg:mx-auto lg:w-full lg:max-w-[1152px] lg:border-0 lg:bg-transparent lg:px-6 lg:pt-0">
          <button
            type="button"
            disabled={!file || busy}
            onClick={send}
            className="flex min-h-[52px] w-full items-center justify-center rounded-md bg-kasaya-deep text-[17px] font-semibold text-surface disabled:bg-line disabled:text-ink-muted"
          >
            {busy ? th.give.sending : th.give.send}
          </button>
        </div>
      )}
    </div>
  );
}
