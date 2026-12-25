'use client';
import Link from 'next/link';
import { useActionState, useEffect, useState, type ReactNode } from 'react';
import { askAction, type AskState } from '@/app/ai/actions';
import { askCopy as t } from '@/i18n/th-ask';
import { site } from '@/i18n/th-site';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';
import { isVisible } from '@/lib/visibility';
import { Hotlines } from '../learn/hotlines';
import { NoteBar } from '../learn/note-bar';
import { IconChevronRight, IconClose, IconLibrary, IconSparkle } from '../ui/icons';
import { Mark } from '../ui/logo';
import { IconArrowUp, IconBan, IconChevronDown, IconPencil, IconSidebar } from './icons';

type Result = NonNullable<AskState['result']>;
type Turn = { q: string; result: Result; from?: AskState };
type Cite = Extract<Result, { kind: 'answer' }>['citations'][number];

const readerHref = (c: Cite) => `/knowledge/tipitaka/${c.path}#p${c.para}`;
const citeLine = (c: Cite) => t.cite(c.volume ? thaiNum(c.volume) : null, c.para, c.edition);

const ghost =
  'inline-flex min-h-touch items-center rounded-[8px] px-[10px] text-[14px] text-ink-muted no-underline hover:bg-surface-subtle hover:text-ink max-md:text-[13px]';
const pill =
  'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink no-underline hover:text-ink';
const iconBtn =
  'flex h-10 w-10 flex-none items-center justify-center rounded-[8px] text-ink-muted hover:bg-surface-subtle hover:text-ink';
const nextStep =
  'flex items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-5 py-[18px] text-ink no-underline hover:border-kasaya-deep hover:text-ink';
const padX = 'px-5 md:px-[clamp(16px,4vw,48px)]';

/**
 * /ai app (AskDeskHome · AskDeskChat · AskDeskSources · AskDeskQuota · RefuseDesktop · AskMobile* · OnlineRefuse ·
 * OnlineAskQuota): rail, 60px top bar, a thread of this visit's questions (kept in the page only, never stored),
 * sources drawer and a composer. The server action does the work and counts the quota. Quota and "no evidence" as
 * the first answer are stand-alone pages. The frame is exactly one viewport high (Shell footer={false}); the app
 * scrolls inside and the standalone pages bring the site footer themselves.
 */
export function AskBox({
  initial,
  canSignIn,
  name,
  footer,
}: {
  initial: AskState;
  canSignIn: boolean;
  /** Signed-in display name (rail member chip). */
  name?: string;
  footer: ReactNode;
}) {
  // "New question" starts a clean app. The left count survives so the rail never shows a stale number.
  const [fresh, setFresh] = useState({ k: 0, left: initial.left });
  return (
    <AskApp
      key={fresh.k}
      initial={{ ...initial, left: fresh.left }}
      canSignIn={canSignIn}
      name={name}
      footer={footer}
      onNew={(left) => setFresh((f) => ({ k: f.k + 1, left }))}
    />
  );
}

function AskApp({
  initial,
  canSignIn,
  name,
  footer,
  onNew,
}: {
  initial: AskState;
  canSignIn: boolean;
  name?: string;
  footer: ReactNode;
  onNew: (left: number) => void;
}) {
  const [s, action, pending] = useActionState(askAction, initial);
  const [turns, setTurns] = useState<Turn[]>([]);
  /** Rail: auto = open from 1024px, closed below; open/closed = the user's choice. */
  const [side, setSide] = useState<'auto' | 'open' | 'closed'>('auto');
  /** Index of the turn whose sources are in the drawer. */
  const [src, setSrc] = useState<number | null>(null);
  const r = s.result;
  // Each server answer is one turn. The newest one shows at once; the effect only files it into `turns`.
  const filed = !r || turns.some((x) => x.from === s);
  const items: Turn[] = filed ? turns : [...turns, { q: s.q, result: r, from: s }];
  useEffect(() => {
    if (!filed) setTurns((old) => [...old, { q: s.q, result: s.result!, from: s }]);
  }, [filed, s]);
  const started = items.length > 0;
  const latest = items[items.length - 1];
  const newQ = () => onNew(s.left);
  const history = isVisible('ask.history');

  if (latest?.result.kind === 'quota')
    return (
      <Standalone footer={footer}>
        <QuotaPage s={s} canSignIn={canSignIn} q={latest.q} />
      </Standalone>
    );
  const refuseFirst = items.length === 1 && latest?.result.kind === 'no_evidence';

  const quotaText = (
    <>
      <span className="flex justify-between text-[14px] text-ink-muted">
        <span>{t.leftLabel}</span>
        <b data-testid="ask-quota" className="text-ink">
          {thaiNum(s.left)} / {thaiNum(s.limit)}
        </b>
      </span>
      <div
        role="progressbar"
        aria-label={t.quotaBar}
        aria-valuemin={0}
        aria-valuemax={s.limit}
        aria-valuenow={s.left}
        className="h-[4px] overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-kasaya"
          style={{ width: `${(100 * s.left) / Math.max(1, s.limit)}%` }}
        />
      </div>
      <span className="text-[14px] text-ink-muted">
        {s.member ? t.captionMember : t.captionVisitor}
      </span>
    </>
  );

  const railCls = side === 'open' ? 'flex' : side === 'closed' ? 'hidden' : 'hidden lg:flex';
  const openBtnCls = side === 'open' ? 'hidden' : side === 'closed' ? 'flex' : 'flex lg:hidden';

  const composer = (
    <Composer
      action={action}
      pending={pending}
      home={!started}
      reset={items.length}
      initialQ={items.length ? '' : s.q}
      left={s.left}
    />
  );

  return (
    <>
      {refuseFirst && latest && (
        <Standalone footer={footer} className="max-md:hidden">
          <RefusePage q={latest.q} onNew={newQ} />
        </Standalone>
      )}
      <div
        className={cn(
          'relative flex min-h-0 flex-1 overflow-hidden bg-ground text-ink',
          refuseFirst && 'md:hidden',
        )}
      >
        <aside
          aria-label={t.railLabel}
          className={cn(
            'w-[clamp(240px,20vw,290px)] flex-none flex-col border-r border-line bg-surface max-md:!hidden',
            railCls,
            side === 'open' &&
              'max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-30 max-lg:w-[240px] max-lg:shadow-[8px_0_28px_rgba(30,29,26,.18)]',
          )}
        >
          <div className="flex h-[60px] flex-none items-center gap-1 pl-4 pr-2">
            <Link
              href="/"
              className="flex min-h-touch flex-1 items-center gap-2 text-ink no-underline hover:text-ink"
            >
              <Mark size={30} className="flex-none" />
              <b className="whitespace-nowrap font-serif text-[21px] font-semibold leading-none">
                {t.brand}
              </b>
            </Link>
            <button
              type="button"
              aria-label={t.hideSide}
              onClick={() => setSide('closed')}
              className={iconBtn}
            >
              <IconSidebar />
            </button>
          </div>
          <nav className="flex flex-none flex-col gap-[2px] px-2 pb-2 pt-1">
            <Link
              href="/ai"
              onClick={() => {
                newQ();
                if (side === 'open') setSide('auto');
              }}
              className="flex min-h-touch items-center gap-[10px] rounded-md bg-surface-subtle px-3 text-[15px] font-bold text-ink no-underline hover:text-ink"
            >
              <IconPencil />
              {t.newQ}
            </Link>
            <Link
              href="/knowledge"
              className="flex min-h-[42px] items-center gap-[10px] rounded-md px-3 text-[15px] text-ink no-underline hover:bg-surface-subtle hover:text-ink"
            >
              <IconLibrary size={20} />
              {t.library}
            </Link>
          </nav>
          <div className="flex min-h-0 flex-1 flex-col gap-[10px] overflow-auto px-4 pb-3 pt-4">
            {/* No history is kept for anyone (MO-6-4): the heading and the words about one stay out until it is. */}
            {history && <span className="text-[14px] font-bold text-ink-muted">{t.history}</span>}
            <p className="text-[14px] text-ink-muted">
              {s.member
                ? t.memberNote
                : history
                  ? `${t.visitorNoHistory} ${t.visitorNote}`
                  : t.visitorNote}
            </p>
            {!s.member && canSignIn && (
              <Link
                href="/login?next=%2Fai"
                className="flex min-h-touch items-center justify-center rounded-full border border-kasaya px-3 text-center text-[14px] font-bold text-ink no-underline hover:text-ink"
              >
                {t.loginForMore}
              </Link>
            )}
          </div>
          <div className="flex flex-none flex-col gap-[6px] border-t border-line px-4 pb-[14px] pt-3">
            {quotaText}
            {s.member && name && (
              <Link
                href="/me"
                className="mt-1 flex min-h-touch items-center gap-3 text-ink no-underline hover:text-ink"
              >
                <span
                  aria-hidden
                  className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-cream-soft text-[16px] font-bold text-kasaya-deep"
                >
                  {Array.from(name)[0]}
                </span>
                <span className="flex min-w-0 flex-col">
                  <b className="truncate text-[14px]">{name}</b>
                  <span className="text-[14px] text-ink-muted">{site.nav.me}</span>
                </span>
              </Link>
            )}
          </div>
        </aside>
        {side === 'open' && (
          <button
            type="button"
            aria-label={t.hideSide}
            onClick={() => setSide('closed')}
            className="absolute inset-0 z-20 cursor-default lg:hidden"
          />
        )}

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[60px] flex-none items-center gap-2 pl-[10px] pr-4 max-md:hidden">
            <button
              type="button"
              aria-label={t.showSide}
              onClick={() => setSide('open')}
              className={cn(iconBtn, 'border border-line', openBtnCls)}
            >
              <IconSidebar />
            </button>
            {started && items[0] ? (
              <p className="min-w-0 flex-1 truncate text-[16px] font-semibold">{items[0].q}</p>
            ) : (
              <p className="flex flex-1 items-center gap-[6px] text-[16px] font-bold text-kasaya-deep">
                <IconSparkle size={20} />
                {t.title}
              </p>
            )}
            <Link href="/ai" aria-label={t.newQ} onClick={newQ} className={iconBtn}>
              <IconPencil />
            </Link>
          </header>

          {started ? (
            <>
              <main className={cn('min-h-0 flex-1 overflow-auto pb-6 pt-2', padX)}>
                <h1 className="sr-only">{t.title}</h1>
                <div className="mx-auto flex max-w-[760px] flex-col gap-[22px]">
                  {items.map((x, i) => {
                    const isLast = i === items.length - 1;
                    const body = (
                      <>
                        <Question q={x.q} />
                        <ResultView
                          r={x.result}
                          q={x.q}
                          first={items.length === 1}
                          onSources={() => setSrc(src === i ? null : i)}
                        />
                      </>
                    );
                    return isLast ? (
                      <div
                        key={i}
                        aria-live="polite"
                        data-testid="ask-result"
                        className="flex flex-col gap-[22px]"
                      >
                        {body}
                      </div>
                    ) : (
                      <div key={i} className="flex flex-col gap-[22px]">
                        {body}
                      </div>
                    );
                  })}
                </div>
              </main>
              <div className={cn('flex-none pb-[14px] pt-2', padX)}>{composer}</div>
            </>
          ) : (
            <main
              className={cn(
                'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pt-6 md:gap-6 md:[justify-content:safe_center] md:pb-16',
                padX,
              )}
            >
              <div className="flex w-full flex-col items-center gap-4 max-md:mt-auto md:contents">
                <div className="flex flex-col items-center gap-2 text-center md:order-1">
                  <IconSparkle size={36} className="text-kasaya-deep md:hidden" />
                  <h1 className="font-serif text-[24px] font-bold md:text-[clamp(24px,2.4vw,32px)]">
                    {t.prompt}
                  </h1>
                  <p className="text-[14px] text-ink-muted md:hidden">{t.emptySub}</p>
                </div>
                <ul
                  aria-label={t.examples}
                  className="mx-auto grid w-full max-w-[760px] grid-cols-2 gap-2 md:gap-[10px] md:order-3 md:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]"
                >
                  {t.exampleList.map(([q, cat]) => (
                    <li key={q}>
                      <Link
                        href={`/ai?q=${encodeURIComponent(q)}`}
                        className="flex h-full flex-col gap-[2px] rounded-[14px] border border-line bg-surface px-[14px] py-3 text-ink no-underline hover:border-kasaya-deep hover:text-ink md:rounded-[16px] md:px-4 md:py-[14px]"
                      >
                        <b className="text-[14px] leading-[1.5] md:text-[15px]">{q}</b>
                        <span className="text-[13px] text-ink-muted md:text-[14px]">{cat}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="sticky bottom-0 -mx-5 bg-ground px-5 pb-[14px] pt-2 md:static md:order-2 md:mx-0 md:p-0">
                {composer}
              </div>
            </main>
          )}
        </section>

        {src !== null && items[src]?.result.kind === 'answer' && (
          <SourcesPanel
            cites={(items[src].result as Extract<Result, { kind: 'answer' }>).citations}
            onClose={() => setSrc(null)}
          />
        )}
      </div>
    </>
  );
}

function Composer({
  action,
  pending,
  home,
  reset,
  initialQ,
  left,
}: {
  action: (form: FormData) => void;
  pending: boolean;
  home: boolean;
  reset: number;
  initialQ: string;
  left: number;
}) {
  return (
    <form action={action} className="mx-auto flex w-full max-w-[760px] flex-col gap-2">
      <div
        className={cn(
          'flex items-end gap-2 rounded-[28px] border border-border bg-surface shadow-[0_4px_16px_rgba(30,29,26,.08)] focus-within:border-kasaya-deep max-md:rounded-[24px] max-md:py-[6px] max-md:pl-[14px] max-md:pr-[6px]',
          home ? 'py-[14px] pl-5 pr-[14px]' : 'py-[10px] pl-[18px] pr-[10px]',
        )}
      >
        <button
          type="button"
          disabled
          aria-label={`${t.scope}`}
          className="flex h-10 flex-none items-center gap-1 whitespace-nowrap rounded-full border border-line bg-ground px-3 text-[14px] text-ink-muted max-md:hidden"
        >
          {t.scope}
          <IconChevronDown size={16} />
        </button>
        <label htmlFor="ask-q" className="sr-only">
          {t.prompt}
        </label>
        <textarea
          id="ask-q"
          name="q"
          key={reset}
          defaultValue={initialQ}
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
          className={cn(
            'max-h-40 min-h-[44px] min-w-0 flex-1 resize-none self-center bg-transparent py-[10px] text-[16px] leading-[1.65] outline-none',
            home && 'md:min-h-[56px]',
          )}
        />
        <button
          disabled={pending}
          aria-label={t.send}
          className="relative flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full bg-kasaya-deep text-surface after:absolute after:-inset-[2px] disabled:opacity-60 max-md:h-10 max-md:w-10"
        >
          <IconArrowUp size={20} />
        </button>
      </div>
      <p role="status" className="text-center text-[14px] text-ink-muted max-md:text-[13px]">
        {pending ? (
          t.sending
        ) : (
          <>
            <span className="max-md:hidden">{t.rules}</span>
            <span className="md:hidden">
              {t.leftShort(thaiNum(left))} · {t.mobileRules}
            </span>
          </>
        )}
      </p>
    </form>
  );
}

function Question({ q }: { q: string }) {
  return (
    <p className="max-w-[85%] self-end whitespace-pre-line rounded-[22px] bg-surface-subtle px-[18px] py-3 text-[16px] leading-[1.7] max-md:text-[15px] md:max-w-[75%]">
      {q}
    </p>
  );
}

function ResultView({
  r,
  q,
  first,
  onSources,
}: {
  r: Result;
  q: string;
  first: boolean;
  onSources: () => void;
}) {
  if (r.kind === 'answer') {
    const n = thaiNum(r.citations.length);
    return (
      <div className="flex flex-col gap-[10px] text-[16px] leading-[1.75] max-md:text-[15px]">
        <p className="rounded-md bg-sand px-3 py-2 text-[13px] leading-normal">{t.sample}</p>
        <p>
          {r.text}
          {r.citations.map((c, i) => (
            <Link
              key={i}
              href={readerHref(c)}
              aria-label={t.citeN(thaiNum(i + 1))}
              className="mx-[2px] inline-flex h-[22px] min-w-[24px] items-center justify-center rounded-full bg-kasaya/25 px-[6px] align-[2px] text-[14px] font-bold leading-none text-kasaya-deep no-underline hover:text-kasaya-deep max-md:text-[13px]"
            >
              {thaiNum(i + 1)}
            </Link>
          ))}
        </p>
        <ol className="-mx-5 mt-1 flex snap-x gap-2 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-2 md:gap-[10px] md:overflow-visible md:px-0">
          {r.citations.map((c, i) => (
            <li key={i} className="w-[250px] flex-none snap-start md:w-auto">
              <Link
                href={readerHref(c)}
                className="flex h-full min-w-0 flex-col gap-[6px] rounded-[14px] border border-line bg-surface px-[14px] py-3 text-ink no-underline hover:border-kasaya-deep hover:text-ink"
              >
                <NumDisc n={i + 1} />
                <b className="text-[15px] leading-normal">{c.title}</b>
                <span
                  data-testid="citation"
                  className="text-[14px] text-ink-muted max-md:text-[13px]"
                >
                  {citeLine(c)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <div className="-ml-[10px] flex flex-wrap gap-[2px]">
          <CopyText
            text={[r.text, ...r.citations.map((c) => `${c.title} · ${citeLine(c)}`)].join('\n')}
          />
          {r.citations[0] && (
            <Link href={readerHref(r.citations[0])} className={ghost}>
              {t.exact}
            </Link>
          )}
          <Link href="/contact" className={ghost}>
            {t.report}
          </Link>
          <button
            type="button"
            onClick={onSources}
            className={cn(ghost, 'font-bold text-kasaya-deep hover:text-kasaya-deep max-md:hidden')}
          >
            {t.viewSources(n)}
          </button>
        </div>
      </div>
    );
  }
  if (r.kind === 'no_evidence')
    return first ? (
      <section className="flex flex-col gap-3 md:hidden">
        <div className="flex flex-col gap-[6px] rounded-[16px] border border-line bg-surface px-4 py-[14px]">
          <b>{t.noEvidence.inThread}</b>
          <span className="text-[14px] text-ink-muted">{t.noEvidence.body}</span>
        </div>
        <h2 className="font-sans text-[19px] font-bold">{t.noEvidence.goOn}</h2>
        <Link
          href={`/search?q=${encodeURIComponent(q)}`}
          className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-[14px] text-ink no-underline hover:text-ink"
        >
          <NextStep label={t.noEvidence.search[0]!} sub={t.noEvidence.search[1]} />
        </Link>
        <Link
          href="#ask-q"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-[14px] text-ink no-underline hover:text-ink"
        >
          <NextStep label={t.noEvidence.narrow[0]!} sub={t.noEvidence.narrow[1]} />
        </Link>
        <p className="rounded-[14px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted">
          {t.noEvidence.closing}
        </p>
      </section>
    ) : (
      <div className="flex flex-col gap-[10px] text-[16px] leading-[1.75]">
        <div className="flex gap-[10px] rounded-[14px] border border-dashed border-border px-4 py-3">
          <span className="flex-none text-ink-muted">
            <IconBan />
          </span>
          <span>
            <b>{t.noEvidence.inThread}</b>
            <br />
            <span className="text-ink-muted">{t.noEvidence.body}</span>
          </span>
        </div>
        <span className="text-[15px] text-ink-muted">
          {t.noEvidence.instead}{' '}
          <Link href={`/search?q=${encodeURIComponent(q)}`}>{t.noEvidence.search[0]}</Link>
        </span>
      </div>
    );
  if (r.kind === 'health')
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-alert/40 bg-surface p-5">
        <h2 className="font-sans text-[22px]">{t.health.title}</h2>
        <p>{t.health.body}</p>
        <Hotlines compact />
        <Link href="/patipatti/safety" className="self-start font-semibold underline">
          {t.health.safety}
        </Link>
      </section>
    );
  if (r.kind === 'attainment')
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
        <h2 className="font-sans text-[22px]">{t.attainment.title}</h2>
        <p>{t.attainment.body}</p>
        <Link href="/pativedha" className={`${pill} self-start`}>
          {t.attainment.cta}
        </Link>
      </section>
    );
  return null;
}

function NumDisc({ n, className }: { n: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-6 w-6 flex-none items-center justify-center rounded-full bg-kasaya/25 text-[14px] font-bold text-kasaya-deep max-md:text-[13px]',
        className,
      )}
    >
      {thaiNum(n)}
    </span>
  );
}

/** Right drawer (AskDeskSources): docked from 1280px, an overlay with shadow below. Text comes straight from the corpus. */
function SourcesPanel({ cites, onClose }: { cites: Cite[]; onClose: () => void }) {
  return (
    <aside
      aria-label={t.sources('').trim()}
      className="flex w-[clamp(320px,28vw,420px)] flex-none flex-col border-l border-line bg-surface max-md:hidden max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-30 max-xl:shadow-[-8px_0_28px_rgba(30,29,26,.18)]"
    >
      <div className="flex h-[60px] flex-none items-center gap-2 border-b border-line pl-[18px] pr-2">
        <h2 className="flex-1 font-sans text-[17px] font-bold">
          {t.sources(thaiNum(cites.length))}
        </h2>
        <button type="button" aria-label={t.closeSources} onClick={onClose} className={iconBtn}>
          <IconClose size={22} />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-[14px] overflow-auto px-[18px] py-4">
        {cites.map((c, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className="flex min-w-0 flex-col gap-[6px] rounded-[14px] border border-line bg-surface px-[14px] py-3">
              <NumDisc n={i + 1} />
              <b className="text-[15px] leading-normal">{c.title}</b>
              <span className="text-[14px] text-ink-muted">{citeLine(c)}</span>
              <p className="border-l-[3px] border-cream-soft pl-3 text-[14px] leading-[1.7] text-ink-muted">
                {c.quote}
              </p>
            </div>
            <Link
              href={readerHref(c)}
              className="inline-flex h-[38px] items-center self-start rounded-md border border-border px-[14px] text-[14px] text-ink no-underline hover:text-ink"
            >
              {t.openExact}
            </Link>
          </div>
        ))}
        <p className="text-[14px] text-ink-muted">{t.sourcesNote}</p>
      </div>
    </aside>
  );
}

/** A page of its own inside the frame (scrolls by itself, brings the site footer from md up). */
function Standalone({
  children,
  footer,
  className,
}: {
  children: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto bg-ground text-ink', className)}
    >
      <div className="flex flex-1 flex-col">{children}</div>
      <div className="max-md:hidden">{footer}</div>
    </div>
  );
}

const bigBtn =
  'inline-flex min-h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-bold no-underline';

/** AskDeskQuota (desktop document page) · OnlineAskQuota (mobile card). */
function QuotaPage({ s, canSignIn, q }: { s: AskState; canSignIn: boolean; q: string }) {
  const login = `/login?next=${encodeURIComponent(`/ai?q=${q}`)}`;
  const visitor = !s.member;
  return (
    <>
      <div className="wrap hidden flex-1 flex-col gap-14 pb-[72px] pt-10 md:flex">
        <section aria-labelledby="quota-h" className="flex flex-col gap-4">
          <span className="text-[15px] font-bold text-kasaya-deep">{t.title}</span>
          <h1 id="quota-h" className="max-w-[20em] font-serif text-[30px] font-bold">
            {t.quota.title(thaiNum(s.limit))}
          </h1>
          <p className="max-w-[36em] text-[19px] text-ink-muted">
            {visitor ? t.quota.visitor : t.quota.member}
          </p>
          <div className="flex flex-wrap gap-3">
            {visitor && canSignIn && (
              <Link
                href={login}
                className={cn(bigBtn, 'bg-kasaya-deep text-surface hover:text-surface')}
              >
                {t.quota.login}
              </Link>
            )}
            <Link
              href="/knowledge"
              className={cn(bigBtn, 'border border-line bg-surface text-ink hover:text-ink')}
            >
              {t.quota.read}
            </Link>
          </div>
        </section>
        {visitor && (
          <>
            <NoteBar>{t.quota.visitorCallout}</NoteBar>
            <section className="flex flex-col gap-[18px]">
              <h2 className="font-serif text-[24px] font-bold">{t.quota.still}</h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
                {t.quota.cards.map(([title, sub, href]) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex min-w-0 flex-col gap-[10px] rounded-[20px] border border-line bg-surface px-7 py-6 text-ink no-underline hover:border-kasaya-deep hover:text-ink"
                  >
                    <span className="text-[19px] font-bold">{title}</span>
                    <span className="text-[15px] text-ink-muted">{sub}</span>
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5 md:hidden">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-ink-muted">
            {t.quota.leftOf(thaiNum(s.left), thaiNum(s.limit))}
          </span>
          <div className="h-[6px] rounded-full bg-sand" />
        </div>
        <div className="flex-1" />
        <section className="flex flex-col gap-[6px] rounded-[16px] border border-kasaya/30 bg-sand/60 px-4 py-[14px]">
          <h2 className="font-sans text-[16px] font-bold">{t.quota.usedUp}</h2>
          <p className="text-[14px] text-ink-muted">
            {visitor ? t.quota.mobileLead : t.quota.member}
          </p>
          {visitor && canSignIn && (
            <Link
              href={login}
              className="mt-[6px] flex min-h-[48px] items-center justify-center rounded-full bg-kasaya-deep font-bold text-surface no-underline hover:text-surface"
            >
              {t.quota.login}
            </Link>
          )}
          <span className="text-[14px] text-ink-muted">{t.quota.meanwhile}</span>
        </section>
        <Link
          href="/search"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-[14px] text-ink no-underline hover:text-ink"
        >
          <NextStep label={t.quota.searchSelf[0]!} sub={t.quota.searchSelf[1]} />
        </Link>
        {visitor && (
          <p className="rounded-[14px] bg-surface-subtle px-[14px] py-3 text-[14px] text-ink-muted">
            {t.quota.visitorNote}
          </p>
        )}
      </div>
    </>
  );
}

/** RefuseDesktop: the first answer is "no evidence", so the page says so on its own. */
function RefusePage({ q, onNew }: { q: string; onNew: () => void }) {
  return (
    <div className="wrap flex-1 pb-[72px] pt-14">
      <div className="grid grid-cols-[minmax(0,760px)_360px] items-start justify-between gap-12 max-lg:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-6">
          <header className="flex flex-col gap-[10px]">
            <h1 className="font-serif text-[30px] font-bold">{t.noEvidence.title}</h1>
            <p className="text-[19px] text-ink-muted">{t.noEvidence.asked(q)}</p>
          </header>
          <p className="rounded-[14px] border border-l-4 border-line border-l-kasaya-warm bg-surface px-4 py-[14px] text-[15px]">
            {t.noEvidence.body}
          </p>
          <h2 className="font-sans text-[19px] font-bold">{t.noEvidence.tryTitle}</h2>
          <ul className="flex flex-col gap-[10px]">
            <li>
              <Link href="/ai" onClick={onNew} className={nextStep}>
                <NextStep label={t.noEvidence.narrow[0]!} sub={t.noEvidence.narrow[1]} />
              </Link>
            </li>
            <li>
              <Link href={`/search?q=${encodeURIComponent(q)}`} className={nextStep}>
                <NextStep label={t.noEvidence.search[0]!} />
              </Link>
            </li>
            <li>
              <Link href="/methodology" className={nextStep}>
                <NextStep label={t.noEvidence.how} />
              </Link>
            </li>
          </ul>
        </div>
        <aside className="sticky top-6 flex flex-col gap-4 max-lg:static">
          <Link
            href="/ai"
            onClick={onNew}
            className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-kasaya-deep px-6 text-[16px] font-semibold text-surface no-underline hover:text-surface"
          >
            {t.noEvidence.askAgain}
          </Link>
        </aside>
      </div>
    </div>
  );
}

function NextStep({ label, sub }: { label: string; sub?: string }) {
  return (
    <>
      <span className="flex min-w-0 flex-col">
        <b className="text-[16px] md:text-[15px]">{label}</b>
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
      className={ghost}
    >
      <span aria-live="polite">
        {done ? (
          t.copied
        ) : (
          <>
            <span className="md:hidden">{t.copy}</span>
            <span className="max-md:hidden">{t.copyCite}</span>
          </>
        )}
      </span>
    </button>
  );
}
