import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Shell } from '@/components/site/shell';
import { pillLink, StateBlock } from '@/components/site/states';
import { preview } from '@/i18n/th-preview';
import { previewText } from '@/lib/preview-text';
import { isPreview } from '@/lib/site-mode';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: preview.closed.metaTitle,
  robots: { index: false, follow: false },
};

/**
 * What a closed page shows in SITE_MODE=preview (the middleware rewrites /login, /me, /admin, /liff, give… here).
 * HTTP 200 with a plain notice rather than 404, so a visitor knows the page exists but is not open yet.
 * Outside preview this route does not exist.
 */
export default function PreviewClosedPage() {
  if (!isPreview()) notFound();
  return (
    <Shell fab={false}>
      <div className="px-4">
        <StateBlock
          title={preview.closed.title}
          body={previewText().closedBody}
          action={
            <Link href="/" className={pillLink}>
              {preview.closed.cta}
            </Link>
          }
        />
      </div>
    </Shell>
  );
}
