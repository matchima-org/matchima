import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  cardWide,
  cardTitle,
  LearnPage,
  NoteBar,
  PillLinks,
  Section,
  tag,
} from '@/components/learn/learn-page';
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
      <Section id="levels" title={t.levelsTitle} lead={t.levelsLead}>
        <div className="grid gap-4 md:grid-cols-3">
          {tr.levels.map((l, i) => (
            <Link key={l.id} href={`/pariyatti/${tr.id}/${l.id}`} className={cardWide}>
              <span className={tag}>{t.levelNo(L.thaiNumber(i + 1))}</span>
              <b className={cardTitle}>{l.name}</b>
              <ul className="list-disc pl-[22px] text-[14px] text-ink-muted md:text-[15px]">
                {l.subjects.map((s) => (
                  <li key={s.id}>{s.name}</li>
                ))}
              </ul>
              <span className="text-[14px] font-bold text-kasaya-deep md:text-[15px]">
                {t.open} ›
              </span>
            </Link>
          ))}
        </div>
      </Section>
      <NoteBar title={t.examTitle}>{t.examBodyTrack}</NoteBar>
      <Section id="other" title={t.otherTracks}>
        <PillLinks
          items={L.TRACKS.filter((x) => x.id !== tr.id).map((x) => ({
            key: x.id,
            href: `/pariyatti/${x.id}`,
            label: x.name,
          }))}
        />
      </Section>
    </LearnPage>
  );
}
