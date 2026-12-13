import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { preview } from '@/i18n/th-preview';
import { findForbidden } from '@/lib/forbidden-words';
import { PreviewBanner } from './preview-banner';

describe('PreviewBanner', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('is shown in preview mode with the preview notice', () => {
    vi.stubEnv('SITE_MODE', 'preview');
    render(<PreviewBanner />);
    expect(screen.getByTestId('preview-banner').textContent).toBe(preview.banner);
  });
  it('renders nothing in live mode', () => {
    vi.stubEnv('SITE_MODE', 'live');
    const { container } = render(<PreviewBanner />);
    expect(container.innerHTML).toBe('');
  });
  it('preview copy has no forbidden words', () => {
    expect(findForbidden(JSON.stringify(preview))).toEqual([]);
  });
});
