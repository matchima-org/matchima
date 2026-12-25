import { previewText } from '@/lib/preview-text';
import { isPreview } from '@/lib/site-mode';

/** Shown on every page in SITE_MODE=preview (above the header, so the header keeps its 72px / 56px height). */
export function PreviewBanner() {
  if (!isPreview()) return null;
  return (
    <div
      role="note"
      data-testid="preview-banner"
      className="bg-kasaya-deep px-4 py-2 text-center text-[14px] font-semibold leading-snug text-surface"
    >
      {previewText().banner}
    </div>
  );
}
