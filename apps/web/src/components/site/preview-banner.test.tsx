import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { preview } from '@/i18n/th-preview';
import { findForbidden } from '@/lib/forbidden-words';
import { PreviewBanner } from './preview-banner';

describe('PreviewBanner', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });
  it('is shown in preview mode with the preview notice', () => {
    vi.stubEnv('SITE_MODE', 'preview');
    render(<PreviewBanner />);
    expect(screen.getByTestId('preview-banner').textContent).toBe(preview.banner);
  });
  // PO 2026-12-25 (MO-14-1): with the real Tipitaka text on the site the banner must not call everything sample data
  it('says the Tipitaka text is real once the corpus is', () => {
    vi.stubEnv('SITE_MODE', 'preview');
    vi.stubEnv('CORPUS_PROVIDER', 'arnon');
    render(<PreviewBanner />);
    const text = screen.getByTestId('preview-banner').textContent;
    expect(text).toBe(
      'ฉบับทดลองแสดงผล · ตัวบทพระไตรปิฎกเป็นของจริง ส่วนอื่นยังเป็นข้อมูลตัวอย่าง · ยังไม่เปิดเข้าสู่ระบบและร่วมบุญ',
    );
    expect(text).not.toContain('เนื้อหาในเว็บนี้เป็นข้อมูลตัวอย่าง');
  });
  it.each(['', 'fake', 'something-else'])(
    'keeps the first wording for the sample corpus (%s)',
    (p) => {
      vi.stubEnv('SITE_MODE', 'preview');
      vi.stubEnv('CORPUS_PROVIDER', p);
      render(<PreviewBanner />);
      expect(screen.getByTestId('preview-banner').textContent).toBe(preview.banner);
    },
  );
  it('renders nothing in live mode', () => {
    vi.stubEnv('SITE_MODE', 'live');
    const { container } = render(<PreviewBanner />);
    expect(container.innerHTML).toBe('');
  });
  it('preview copy has no forbidden words', () => {
    expect(findForbidden(JSON.stringify(preview))).toEqual([]);
  });
});
