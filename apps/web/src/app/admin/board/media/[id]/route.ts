import type { NextRequest } from 'next/server';
import { boardFile } from '@/lib/board/files';
import { ADMIN } from '@/lib/session';

/** For the moderator's queue only: a file that is still waiting for the check opens for nobody else but its owner. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = encodeURIComponent((await params).id);
  return boardFile(req, `admin/board/media/${id}`, req.cookies.get(ADMIN)?.value);
}
