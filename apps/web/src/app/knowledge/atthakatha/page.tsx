import type { Metadata } from 'next';
import { CommentaryPage } from '@/components/knowledge/commentary-page';
import { knowledge } from '@/i18n/th-knowledge';

export const metadata: Metadata = { title: knowledge.commentary.atthakatha[0] };
export const dynamic = 'force-dynamic';

export default function Page() {
  return <CommentaryPage kind="atthakatha" />;
}
