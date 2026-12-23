import type { NextRequest } from 'next/server';
import { boardFile } from '@/lib/board/files';
import { ACCESS } from '@/lib/session';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = encodeURIComponent((await params).id);
  return boardFile(req, `board/media/${id}`, req.cookies.get(ACCESS)?.value);
}
