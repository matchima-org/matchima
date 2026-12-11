import type { Metadata } from 'next';
import Link from 'next/link';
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

const t = learn.patipatti;
export const metadata: Metadata = { title: t.start };

/** /patipatti/start (PatipattiStart · M). */
export default function Start() {
  return (
    <LearnPage
      here="/patipatti/start"
      crumbs={[[t.title, '/patipatti'], [t.start]]}
      eyebrow={`${t.title} · เริ่มต้น`}
      title={t.start}
      lead={learn.blank}
    >
      <Section id="steps" title={t.steps}>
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
