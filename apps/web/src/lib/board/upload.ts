'use client';
import type { BoardMediaView } from '@matchima/shared';
import { board as t } from '@/i18n/th-board';
import { BffError, csrf, CSRF_HEADER } from '../bff-client';

export interface Upload {
  done: Promise<BoardMediaView>;
  cancel: () => void;
}

/** One file to /bff/board/media. XMLHttpRequest, because fetch cannot say how much has been sent. */
export function uploadBoardFile(
  kind: 'IMAGE' | 'AUDIO',
  file: File,
  opts: { recordedSec?: number; onProgress: (pct: number) => void },
): Upload {
  const form = new FormData();
  // the api reads the fields before the file, so they go first
  form.set('kind', kind);
  if (opts.recordedSec) form.set('recordedSec', String(opts.recordedSec));
  form.set('file', file, file.name);
  const x = new XMLHttpRequest();
  const done = new Promise<BoardMediaView>((resolve, reject) => {
    const fail = (status: number, body?: { code?: string; message?: string }) =>
      reject(new BffError(status, body?.code ?? 'ERROR', body?.message ?? t.form.errors.upload));
    x.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress(Math.round((e.loaded / e.total) * 100));
    };
    x.onload = () => {
      let body: unknown;
      try {
        body = JSON.parse(x.responseText);
      } catch {
        return fail(x.status);
      }
      if (x.status === 201) resolve(body as BoardMediaView);
      else fail(x.status, body as { code?: string; message?: string });
    };
    x.onerror = () => fail(0);
    x.onabort = () => fail(0);
    x.open('POST', '/bff/board/media');
    x.setRequestHeader(CSRF_HEADER, csrf());
    x.setRequestHeader('accept', 'application/json');
    x.send(form);
  });
  return { done, cancel: () => x.abort() };
}
