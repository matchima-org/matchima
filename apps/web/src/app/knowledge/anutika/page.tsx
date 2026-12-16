import { redirect } from 'next/navigation';
import { commentaryHref } from '@/components/knowledge/commentary-page';

export const dynamic = 'force-dynamic';

/** Its own section of the one commentary page (HoTraiAttha). */
export default function Page() {
  redirect(commentaryHref('anutika'));
}
