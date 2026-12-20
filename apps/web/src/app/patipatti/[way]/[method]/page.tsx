import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BlankSteps,
  CiteBox,
  LearnPage,
  pillGhostLg,
  PillLinks,
  pillPrimaryLg,
  Section,
} from '@/components/learn/learn-page';
import { Hotlines, SafeBar } from '@/components/learn/hotlines';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.patipatti;
type P = { params: Promise<{ way: string; method: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params;
  return { title: L.findWay(p.way, p.method)?.method.name ?? t.title };
}

/** /patipatti/[way]/[method] (PatipattiWay · M). */
export default async function WayPage({ params }: P) {
  const p = await params;
  const f = L.findWay(p.way, p.method);
  if (!f) notFound();
  return (
    <LearnPage
      here={`/patipatti/${f.way.id}/${f.method.id}`}
      crumbs={[[t.title, '/patipatti'], [f.way.name], [f.method.name]]}
      eyebrow={`${t.title} · แนวทาง · ${f.way.name}`}
      title={f.method.name}
      lead={learn.blank}
      chips={[{ label: f.way.name }]}
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <Section id="how" title={t.howTo}>
          <BlankSteps n={5} bare />
        </Section>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap">
          <Link href="/patipatti#timer" className={pillPrimaryLg}>
            {t.toTimer}
          </Link>
          {L.COURSES.map((c) => (
            <Link key={c.id} href={`/patipatti/course/${c.id}`} className={pillGhostLg}>
              {c.title}
            </Link>
          ))}
        </div>
        <Section id="src" title={t.source}>
          <CiteBox />
        </Section>
        <Section id="caution" title={t.cautionTitle}>
          <ul className="flex flex-col gap-2">
            {[1, 2, 3].map((n) => (
              <li
                key={n}
                className="flex flex-col gap-1 rounded-[14px] border border-line bg-surface px-5 py-[14px]"
              >
                <b className="text-[15px]">{t.cautionItem(L.thaiNumber(n))}</b>
                <span className="text-[14px] text-ink-muted">{t.caution}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <Section id="other" title={t.otherWays}>
        <PillLinks
          items={L.WAYS.flatMap((w) =>
            w.methods
              .filter((m) => w.id !== f.way.id || m.id !== f.method.id)
              .map((m) => ({
                key: `${w.id}-${m.id}`,
                href: `/patipatti/${w.id}/${m.id}`,
                label: w.id === f.way.id ? m.name : `${m.name} (${t.wayShort[w.id]})`,
              })),
          )}
        />
      </Section>
      <SafeBar />
      <Hotlines />
    </LearnPage>
  );
}
