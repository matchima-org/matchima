'use client';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { askAction, type AskState } from '@/app/ai/actions';
import { askCopy as t } from '@/i18n/th-ask';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';
import { Hotlines } from '../learn/hotlines';
import { IconArrowRight, IconChevronRight, IconSparkle } from '../ui/icons';

const pill =
  'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink no-underline hover:text-ink';

const nextStep =
  'flex items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-5 py-4 text-ink no-underline hover:border-kasaya-deep hover:text-ink';

type Turn = { q: string; result: NonNullable<AskState['result']> };

/**
 * /ai app (AskDeskHome · AskDeskChat · AskDeskSources · AskDeskQuota · AskMobile* · Refuse*): rail with new question and
 * quota, a thread of this visit's questions (kept in the page only, never stored), sources beside the latest answer,
 * and a pill composer. The server action does the work and counts the quota.
 */
export function AskBox({
  initial,
  examples,
  canSignIn,
}: {
  initial: AskState;
  examples: readonly string[];
  canSignIn: boolean;
}) {
  const [s, action, pending] = useActionState(askAction, initial);
  const [turns, setTurns] = useState<Turn[]>([]);
  const last = useRef<AskState>(initial);
  useEffect(() => {
    if (s !== last.current && s.result) setTurns((old) => [...old, { q: s.q, result: s.result! }]);
    last.current = s;
  }, [s]);
  const earlier = turns.slice(0, -1);
  const r = s.result;

  return (
    <div className="grid min-h-[calc(100dvh-72px)] grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="order-3 flex flex-col gap-4 border-line px-5 pb-6 text-[14px] lg:order-none lg:row-span-2 lg:border-r lg:bg-surface lg:p-5">
        <Link
          href="/ai"
          className="hidden min-h-touch items-center gap-2 self-stretch rounded-full bg-sand px-4 font-semibold text-ink no-underline hover:text-ink lg:inline-flex"
        >
          ✎ {t.newQ}
        </Link>
        <Link
          href="/knowledge"
          className="hidden min-h-touch items-center gap-2 self-stretch rounded-full px-4 font-semibold text-ink no-underline hover:bg-surface-subtle hover:text-ink lg:inline-flex"
        >
          {t.library}
        </Link>
        <div className="flex flex-col gap-2 lg:mt-auto">
          <p data-testid="ask-quota" className="font-semibold text-ink">
            {t.left(thaiNum(s.left), thaiNum(s.limit), s.member)}
          </p>
          <div
            role="progressbar"
            aria-label={t.quotaBar}
            aria-valuemin={0}
            aria-valuemax={s.limit}
            aria-valuenow={s.left}
            className="h-[6px] overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full bg-kasaya"
              style={{ width: `${(100 * s.left) / Math.max(1, s.limit)}%` }}
            />
          </div>
          <p className="text-[13px] text-ink-muted">{s.member ? t.memberNote : t.visitorNote}</p>
          {!s.member && canSignIn && (
            <Link href="/login?next=%2Fai" className="font-semibold underline">
              {t.loginForMore}
            </Link>
          )}
        </div>
      </aside>

      <div className="order-1 flex min-w-0 flex-col gap-6 px-5 py-8 lg:order-none lg:px-10">
        {turns.length > 0 && <h1 className="sr-only">{t.title}</h1>}
        {turns.length === 0 && (
          <div className="mx-auto flex w-full max-w-[720px] flex-col items-center gap-3 pt-4 text-center lg:pt-16">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sand text-kasaya-deep">
              <IconSparkle size={28} />
            </span>
            <h1 className="font-serif text-[26px] font-bold leading-[1.35] md:text-[32px]">
              {t.prompt}
            </h1>
            <p className="text-balance text-ink-muted">{t.emptySub}</p>
            <ul
              aria-label={t.examples}
              className="mt-4 grid w-full grid-cols-1 gap-3 sm:grid-cols-3"
            >
              {examples.map((q) => (
                <li key={q}>
                  <Link
                    href={`/ai?q=${encodeURIComponent(q)}`}
                    className="flex h-full min-h-[72px] items-center rounded-lg border border-line bg-surface p-4 text-left text-[15px] font-semibold text-ink no-underline shadow-sm hover:border-kasaya-deep hover:text-ink"
                  >
                    {q}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {earlier.map((x, i) => (
          <div key={i} className="mx-auto flex w-full max-w-[1100px] flex-col gap-3">
            <Question q={x.q} />
            <ResultView r={x.result} q={x.q} member={s.member} canSignIn={canSignIn} />
          </div>
        ))}
        {r && (
          <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-3">
            <Question q={s.q} />
            <div aria-live="polite" data-testid="ask-result">
              <ResultView r={r} q={s.q} member={s.member} canSignIn={canSignIn} latest />
            </div>
          </div>
        )}
      </div>

      <form
        action={action}
        className="sticky bottom-[64px] order-2 z-10 mx-auto flex w-full max-w-[860px] flex-col gap-2 bg-ground px-5 pb-4 pt-2 md:bottom-0 lg:order-none lg:col-start-2"
      >
        <div className="flex items-end gap-2 rounded-[28px] border border-border bg-surface py-2 pl-5 pr-2 shadow-sm focus-within:border-kasaya-deep">
          <label htmlFor="ask-q" className="sr-only">
            {t.prompt}
          </label>
          <textarea
            id="ask-q"
            name="q"
            key={turns.length}
            defaultValue={turns.length ? '' : s.q}
            required
            maxLength={500}
            rows={1}
            placeholder={t.placeholder}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent py-[10px] text-[17px] outline-none"
          />
          <span className="mb-[6px] hidden flex-none rounded-full bg-surface-subtle px-3 py-1 text-[13px] text-ink-muted sm:inline">
            {t.scope}
          </span>
          <button
            disabled={pending}
            aria-label={t.send}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-kasaya-deep text-surface disabled:opacity-60"
          >
            <IconArrowRight className="-rotate-90" size={20} />
          </button>
        </div>
        <p role="status" className="text-center text-[12px] text-ink-muted">
          {pending ? t.sending : t.rules}
        </p>
      </form>
    </div>
  );
}

function Question({ q }: { q: string }) {
  return (
    <p className="max-w-[80%] self-end rounded-[20px] rounded-br-md bg-sand px-4 py-3 text-[16px]">
      {q}
    </p>
  );
}

function ResultView({
  r,
  q,
  member,
  canSignIn,
  latest = false,
}: {
  r: Turn['result'];
  q: string;
  member: boolean;
  canSignIn: boolean;
  latest?: boolean;
}) {
  const H = latest ? 'h2' : 'h3';
  if (r.kind === 'answer')
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <article className="flex flex-col gap-4">
          <p className="rounded-md bg-sand px-3 py-2 text-[13px]">{t.sample}</p>
          <p className="font-reading text-reader">{r.text}</p>
          <div className="flex flex-wrap gap-2 text-[14px]">
            <CopyText text={r.text} />
            <Link href="/contact" className={pill}>
              {t.report}
            </Link>
          </div>
        </article>
        <aside aria-label={t.sources(thaiNum(r.citations.length))} className="flex flex-col gap-3">
          <H className="font-sans text-[16px] font-semibold">
            {t.sources(thaiNum(r.citations.length))}
          </H>
          <ol className="flex flex-col gap-3">
            {r.citations.map((c, i) => (
              <li key={i} className="flex gap-3 rounded-lg border border-line bg-surface p-4">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-kasaya-deep text-[13px] font-bold text-surface">
                  {thaiNum(i + 1)}
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <b>{c.title}</b>
                  <span data-testid={latest ? 'citation' : undefined} className="text-[14px]">
                    {t.cite(c.volume ? thaiNum(c.volume) : null, c.para, c.edition)}
                  </span>
                  <span className="text-[14px] text-ink-muted">{c.quote}</span>
                  <Link
                    href={`/knowledge/tipitaka/${c.path}#p${c.para}`}
                    className="text-[14px] font-semibold underline"
                  >
                    {t.open}
                  </Link>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    );
  if (r.kind === 'no_evidence')
    return (
      <section className="flex w-full max-w-[760px] flex-col gap-5">
        <header className="flex flex-col gap-2">
          <H className={cn('text-[22px]', latest && 'lg:text-[36px]')}>{t.noEvidence.title}</H>
          <p className="hidden text-[18px] text-ink-muted lg:block">{t.noEvidence.asked(q)}</p>
        </header>
        <p className="rounded-[14px] border border-l-4 border-line border-l-kasaya-warm bg-surface px-4 py-[14px] text-[15px]">
          {t.noEvidence.body}
        </p>
        <b className="text-[19px]">{t.noEvidence.tryTitle}</b>
        <ul className="flex flex-col gap-[10px]">
          {latest && (
            <li>
              <a href="#ask-q" className={nextStep}>
                <NextStep label={t.noEvidence.narrow[0]!} sub={t.noEvidence.narrow[1]} />
              </a>
            </li>
          )}
          <li>
            <Link href={`/search?q=${encodeURIComponent(q)}`} className={nextStep}>
              <NextStep label={t.noEvidence.search[0]!} sub={t.noEvidence.search[1]} />
            </Link>
          </li>
          <li>
            <Link href="/methodology" className={nextStep}>
              <NextStep label={t.noEvidence.how} />
            </Link>
          </li>
        </ul>
        <p className="rounded-[14px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted">
          {t.noEvidence.closing}
        </p>
      </section>
    );
  if (r.kind === 'health')
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-alert/40 bg-surface p-5">
        <H className="text-[22px]">{t.health.title}</H>
        <p>{t.health.body}</p>
        {latest && <Hotlines compact />}
        <Link href="/patipatti/safety" className="self-start font-semibold underline">
          {t.health.safety}
        </Link>
      </section>
    );
  if (r.kind === 'attainment')
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
        <H className="text-[22px]">{t.attainment.title}</H>
        <p>{t.attainment.body}</p>
        <Link href="/pativedha" className={`${pill} self-start`}>
          {t.attainment.cta}
        </Link>
      </section>
    );
  return (
    <section
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-line bg-surface p-5',
        latest && 'lg:p-10',
      )}
    >
      <span className="text-[14px] font-semibold text-kasaya-deep">{t.title}</span>
      <H className={cn('text-[22px]', latest && 'lg:text-[36px]')}>
        {t.quota.title(thaiNum(r.limit))}
      </H>
      <p className="text-[17px]">{member ? t.quota.member : t.quota.visitor}</p>
      <div className="flex flex-wrap gap-2">
        {!member && canSignIn && (
          <Link
            href={`/login?next=${encodeURIComponent(`/ai?q=${q}`)}`}
            className="inline-flex min-h-touch items-center rounded-full bg-kasaya-deep px-5 font-semibold text-surface no-underline hover:text-surface"
          >
            {t.quota.login}
          </Link>
        )}
        <Link href="/knowledge" className={pill}>
          {t.quota.read}
        </Link>
      </div>
    </section>
  );
}

function NextStep({ label, sub }: { label: string; sub?: string }) {
  return (
    <>
      <span className="flex min-w-0 flex-col">
        <b>{label}</b>
        {sub && <span className="text-[14px] text-ink-muted">{sub}</span>}
      </span>
      <IconChevronRight size={18} className="flex-none" />
    </>
  );
}

function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        })
      }
      className={pill}
    >
      <span aria-live="polite">{done ? t.copied : t.copy}</span>
    </button>
  );
}
