import { boardEnabled, liveEnabled } from '@matchima/shared';
import { type NextRequest, NextResponse } from 'next/server';
import { board as t } from '@/i18n/th-board';
import { findSuttas } from '@/lib/board/suttas';

/**
 * What the popup of an @ tag lists, in ลานสนทนา and in the form of a live room. Answered here and not by the api: only
 * the web server knows the corpus.
 */
export async function GET(req: NextRequest) {
  const none = { 'cache-control': 'no-store' };
  if (!boardEnabled() && !liveEnabled())
    return NextResponse.json({ code: 'NOT_FOUND' }, { status: 404, headers: none });
  const found = await findSuttas((req.nextUrl.searchParams.get('q') ?? '').slice(0, 100));
  return found === 'unavailable'
    ? NextResponse.json(
        { code: 'CORPUS_UNAVAILABLE', message: t.pick.down },
        { status: 503, headers: none },
      )
    : NextResponse.json({ items: found }, { headers: none });
}
