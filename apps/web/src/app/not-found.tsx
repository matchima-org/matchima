import Link from 'next/link';
import { Shell } from '@/components/site/shell';
import { th } from '@/i18n/th';

export default function NotFound() {
  return (
    <Shell narrow="liff">
      <div className="flex flex-col items-center gap-4 p-10 text-center">
        <h1 className="text-[28px]">{th.errors.notFound}</h1>
        <Link href="/" className="font-semibold">
          {th.errors.home}
        </Link>
      </div>
    </Shell>
  );
}
