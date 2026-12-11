import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BlankSteps,
  CiteBox,
  LearnPage,
  pillGhost,
  pillPrimary,
  Section,
} from '@/components/learn/learn-page';
import { Hotlines } from '@/components/learn/hotlines';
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
    >
      <Section id="how" title={t.howTo}>
        <BlankSteps n={5} />
      </Section>
      <Section id="src" title={t.source}>
        <CiteBox />
      </Section>
      <div className="flex flex-wrap gap-3">
        <Link href="/patipatti#timer" className={pillPrimary}>
          {t.toTimer}
        </Link>
        <Link href="/patipatti/safety" className={pillGhost}>
          {t.safety}
        </Link>
      </div>
      <Hotlines />
    </LearnPage>
  );
}
