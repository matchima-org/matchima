import type { Metadata } from 'next';
import { InfoPage } from '@/components/site/info-page';
import { site } from '@/i18n/th-site';

const m = site.methodology;
export const metadata: Metadata = { title: m.title };

/** /methodology (boards MethodologyDesktop · OnlineMethodology; review levels from OnlineAboutDesktop). */
export default function Methodology() {
  return (
    <InfoPage
      dark
      title={m.title}
      sub={m.sub}
      tocLabel={m.toc}
      toc={[
        ...m.items.map((i) => ({ id: i.id, label: i.title })),
        { id: 'review', label: m.reviewTitle },
      ]}
    >
      {m.items.map((i) => (
        <section key={i.id} id={i.id} className="flex flex-col gap-1">
          <h2 className="font-serif text-[22px] font-bold text-surface md:text-[24px]">
            {i.title}
          </h2>
          <p className="text-[18px] leading-[1.8]">{i.body}</p>
        </section>
      ))}
      <section id="review" className="flex flex-col gap-3">
        <h2 className="font-serif text-[22px] font-bold text-surface md:text-[24px]">
          {m.reviewTitle}
        </h2>
        <p className="text-[18px] leading-[1.8]">{m.reviewSub}</p>
        <div className="rounded-[12px] border-l-4 border-kasaya bg-maroon-card p-4">
          <b>{m.principleTitle}</b>
          <p className="mt-1">{m.principle}</p>
        </div>
        <ul className="flex flex-col gap-3">
          {m.levels.map(([t, b]) => (
            <li key={t} className="rounded-[12px] bg-maroon-card p-4">
              <b className="text-surface">{t}</b>
              <p className="text-[14px]">{b}</p>
            </li>
          ))}
        </ul>
        <ul className="grid gap-3 sm:grid-cols-3">
          {m.roles.map(([t, b]) => (
            <li key={t} className="rounded-[12px] bg-maroon-card p-4">
              <b className="font-serif text-surface">{t}</b>
              <p className="text-[14px]">{b}</p>
            </li>
          ))}
        </ul>
      </section>
    </InfoPage>
  );
}
