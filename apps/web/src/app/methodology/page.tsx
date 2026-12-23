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
      toc={m.items.map((i) => ({ id: i.id, label: i.title }))}
      after={<Review />}
    >
      {m.items.map((i) => (
        <section key={i.id} id={i.id} className="flex flex-col gap-1">
          <h2 className="font-serif text-[19px] font-bold text-ink md:text-[24px] md:text-surface">
            {i.title}
          </h2>
          <p className="text-[16px] leading-[1.75] text-ink md:text-[18px] md:leading-[1.8] md:text-surface/[.82]">
            {i.body}
          </p>
        </section>
      ))}
    </InfoPage>
  );
}

/** การตรวจเนื้อหา: under the band, on the light page, with white rows (both boards). */
function Review() {
  return (
    <section aria-labelledby="review" className="flex flex-col gap-4">
      <div className="flex flex-col gap-[6px]">
        <h2 id="review" className="text-[24px]">
          {m.reviewTitle}
        </h2>
        <p className="text-[16px] text-ink-muted">{m.reviewSub}</p>
      </div>
      <div className="flex flex-col gap-[6px] rounded-[16px] border-l-4 border-kasaya-warm px-[22px] py-[18px]">
        <b className="text-[16px]">{m.principleTitle}</b>
        <p className="text-[16px]">{m.principle}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {m.levels.map(([t, b]) => (
          <li
            key={t}
            className="flex min-h-[64px] flex-col justify-center gap-[2px] rounded-[14px] border border-line bg-surface px-5 py-[14px]"
          >
            <b className="text-[16px]">{t}</b>
            <span className="text-[14px] text-ink-muted">{b}</span>
          </li>
        ))}
      </ul>
      <ul className="grid gap-4 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
        {m.roles.map(([t, b]) => (
          <li
            key={t}
            className="flex min-w-0 flex-col gap-[10px] rounded-[20px] border border-line bg-surface px-7 py-6"
          >
            <b className="text-[18px]">{t}</b>
            <span className="text-[15px] text-ink-muted">{b}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
