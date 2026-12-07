'use client';
import './globals.css';
import { th } from '@/i18n/th';

/** Last-resort error page (the root layout itself failed). Thai, no error details. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="th">
      <body className="bg-ground text-ink">
        <main className="mx-auto flex max-w-liff flex-col items-center gap-4 p-10 text-center">
          <h1 className="text-[24px]">{th.errors.generic}</h1>
          <button
            onClick={reset}
            className="min-h-control rounded-md border border-border bg-surface px-5 font-semibold"
          >
            ลองอีกครั้ง
          </button>
          {/* plain link: the router may be the thing that failed */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="font-semibold">
            {th.errors.home}
          </a>
        </main>
      </body>
    </html>
  );
}
