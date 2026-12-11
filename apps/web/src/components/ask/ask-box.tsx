'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { askAction, type AskState } from '@/app/ai/actions';
import { askCopy as t } from '@/i18n/th-ask';
import { thaiNum } from '@/lib/thai-num';
import { Hotlines } from '../learn/hotlines';

const pill =
  'inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-4 text-[14px] font-semibold text-ink no-underline hover:text-ink';

/** AskDeskHome / AskDeskChat / RefuseDesktop / AskDeskQuota in one client box (server action does the work). */
export function AskBox({ initial, examples }: { initial: AskState; examples: readonly string[] }) {
  const [s, action, pending] = useActionState(askAction, initial);
  const r = s.result;
  return (
    <div className="flex flex-col gap-6">
      <p data-testid="ask-quota" className="text-[14px] text-ink-muted">
        {t.left(thaiNum(s.left), thaiNum(s.limit), s.member)}
      </p>
      <form action={action} className="flex flex-col gap-3">
        <label htmlFor="ask-q" className="text-[20px] font-semibold">
          {t.prompt}
        </label>
        <textarea
          id="ask-q"
          name="q"
          defaultValue={s.q}
          required
          maxLength={500}
          rows={3}
          className="rounded-lg border border-border bg-surface p-4 text-[17px]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-ink-muted">{t.scope}</span>
          <button
            disabled={pending}
            className="min-h-touch rounded-full bg-kasaya-deep px-8 font-semibold text-surface disabled:opacity-60"
          >
            {pending ? t.sending : t.send}
          </button>
        </div>
        <p className="text-[13px] text-ink-muted">{t.rules}</p>
      </form>
      {!r && (
        <ul className="flex flex-wrap gap-2" aria-label="ตัวอย่างคำถาม">
          {examples.map((q) => (
            <li key={q}>
              <Link href={`/ai?q=${encodeURIComponent(q)}`} className={pill}>
                {q}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div aria-live="polite" data-testid="ask-result">
        {r?.kind === 'answer' && (
          <article className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
            <p className="rounded-md bg-sand px-3 py-2 text-[13px]">{t.sample}</p>
            <p className="font-reading text-reader">{r.text}</p>
            <h2 className="font-sans text-[16px] font-semibold">
              {t.sources(thaiNum(r.citations.length))}
            </h2>
            <ol className="flex flex-col gap-3">
              {r.citations.map((c, i) => (
                <li key={i} className="flex flex-col gap-1 border-l-4 border-kasaya-deep pl-3">
                  <b>
                    {thaiNum(i + 1)} {c.title}
                  </b>
                  <span data-testid="citation" className="text-[14px]">
                    {t.cite(c.volume ? thaiNum(c.volume) : null, c.para, c.edition)}
                  </span>
                  <span className="text-[14px] text-ink-muted">{c.quote}</span>
                  <Link
                    href={`/knowledge/tipitaka/${c.path}#p${c.para}`}
                    className="text-[14px] font-semibold underline"
                  >
                    {t.open}
                  </Link>
                </li>
              ))}
            </ol>
          </article>
        )}
        {r?.kind === 'no_evidence' && (
          <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
            <h2 className="text-[22px]">{t.noEvidence.title}</h2>
            <p>{t.noEvidence.body}</p>
            <b>{t.noEvidence.tryTitle}</b>
            <ul className="list-disc pl-5">
              {t.noEvidence.tips.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Link href={`/search?q=${encodeURIComponent(s.q)}`} className={pill}>
                {t.noEvidence.search}
              </Link>
              <Link href="/methodology" className={pill}>
                {t.noEvidence.how}
              </Link>
            </div>
          </section>
        )}
        {r?.kind === 'health' && (
          <section className="flex flex-col gap-3 rounded-lg border border-alert/40 bg-surface p-5">
            <h2 className="text-[22px]">{t.health.title}</h2>
            <p>{t.health.body}</p>
            <Hotlines compact />
            <Link href="/patipatti/safety" className="self-start font-semibold underline">
              {t.health.safety}
            </Link>
          </section>
        )}
        {r?.kind === 'attainment' && (
          <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
            <h2 className="text-[22px]">{t.attainment.title}</h2>
            <p>{t.attainment.body}</p>
            <Link href="/pativedha" className={`${pill} self-start`}>
              {t.attainment.cta}
            </Link>
          </section>
        )}
        {r?.kind === 'quota' && (
          <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
            <h2 className="text-[22px]">{t.quota.title(thaiNum(r.limit))}</h2>
            <p>{s.member ? t.quota.member : t.quota.visitor}</p>
            <div className="flex flex-wrap gap-2">
              {!s.member && (
                <Link
                  href={`/login?next=${encodeURIComponent(`/ai?q=${s.q}`)}`}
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
        )}
      </div>
    </div>
  );
}
