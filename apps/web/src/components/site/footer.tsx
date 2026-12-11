import { DISCLAIMER } from '@matchima/shared';
import Link from 'next/link';
import { th } from '@/i18n/th';

/** Footer must carry the disclaimer (design README). */
export function SiteFooter() {
  return (
    <footer className="bg-ink text-ground">
      <div className="mx-auto flex max-w-content flex-wrap justify-between gap-8 px-4 py-12 lg:px-6">
        <div className="flex max-w-[420px] flex-col gap-[10px]">
          <span className="font-serif text-[20px] font-semibold">
            {th.brand.name} · {th.brand.thai}
          </span>
          <span className="text-[14px] opacity-85">{DISCLAIMER}</span>
        </div>
        <nav aria-label="ลิงก์ท้ายเว็บ" className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
          <Link
            href="/giving/transparency"
            className="inline-flex min-h-touch items-center text-ground hover:text-ground"
          >
            {th.nav.about}
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-touch items-center text-ground hover:text-ground"
          >
            {th.footer.privacy}
          </Link>
          <Link
            href="/terms"
            className="inline-flex min-h-touch items-center text-ground hover:text-ground"
          >
            {th.footer.terms}
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-touch items-center text-ground hover:text-ground"
          >
            {th.footer.contact}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
