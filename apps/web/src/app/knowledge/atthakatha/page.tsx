import type { Metadata } from 'next';
import { CommentaryPage } from '@/components/knowledge/commentary-page';
import { knowledge } from '@/i18n/th-knowledge';
import type { Commentary } from '@/lib/corpus';

export const metadata: Metadata = { title: knowledge.commentaryTitle };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const current: Commentary = type === 'tika' || type === 'anutika' ? type : 'atthakatha';
  return <CommentaryPage current={current} />;
}
