import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { card, LearnPage, Section } from '@/components/learn/learn-page';
import { learn } from '@/i18n/th-learn';
import * as L from '@/lib/learning';

const t = learn.pariyatti;
type P = { params: Promise<{ track: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: L.findTrack((await params).track)?.name ?? t.title };
}

/** /pariyatti/[track] (PariyattiTrack · M). */
export default async function TrackPage({ params }: P) {
  const tr = L.findTrack((await params).track);
  if (!tr) notFound();
  return (
    <LearnPage
      here={`/pariyatti/${tr.id}`}
      crumbs={[[t.title, '/pariyatti'], [tr.name]]}
      eyebrow={`${t.title} · ${t.tracksTitle}`}
      title={tr.name}
      lead={learn.blank}
    >
      <Section id="levels" title={t.levelsTitle}>
        <div className="grid gap-4 md:grid-cols-3">
          {tr.levels.map((l, i) => (
            <Link key={l.id} href={`/pariyatti/${tr.id}/${l.id}`} className={card}>
              <span className="text-[13px] text-ink-muted">ชั้นที่ {L.thaiNumber(i + 1)}</span>
              <b className="font-serif text-[21px]">{l.name}</b>
              <ul className="text-[14px] text-ink-muted">
                {l.subjects.map((s) => (
                  <li key={s.id}>{s.name}</li>
                ))}
              </ul>
              <span className="text-[14px] font-semibold text-kasaya-deep">{t.open} ›</span>
            </Link>
          ))}
        </div>
      </Section>
    </LearnPage>
  );
}
