'use client';
import Link from 'next/link';
import { th } from '@/i18n/th';

/** Thai error page. No error details are shown to users. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-liff flex-col items-center gap-4 p-10 text-center">
      <h1 className="text-[24px]">{th.errors.generic}</h1>
      <button
        onClick={reset}
        className="min-h-control rounded-md border border-border bg-surface px-5 font-semibold"
      >
        ลองอีกครั้ง
      </button>
      <Link href="/" className="font-semibold">
        {th.errors.home}
      </Link>
    </main>
  );
}
