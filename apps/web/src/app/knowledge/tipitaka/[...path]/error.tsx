'use client';
import { ErrorState } from '@/components/site/error-state';
import { site } from '@/i18n/th-site';

/** Reading-room error (board OnlineStateError: โหลดตัวบทไม่สำเร็จ · ลองอีกครั้ง · กลับห้องอ่าน). */
export default function ReaderError({ reset }: { error: Error; reset: () => void }) {
  const s = site.states.readerError;
  return (
    <ErrorState
      title={s.title}
      body={s.body}
      retry={s.cta}
      onRetry={reset}
      back={{ href: '/knowledge/tipitaka', label: s.back }}
    />
  );
}
