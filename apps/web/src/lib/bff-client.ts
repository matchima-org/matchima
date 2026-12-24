'use client';
/** Browser → /bff/* (same origin). Sends the CSRF double-submit header; never sees the api tokens. */
const CSRF_COOKIE = 'sd_csrf';
export const CSRF_HEADER = 'x-sd-csrf';

export function csrf(): string {
  const m = document.cookie.match(new RegExp(`(?:^|; )${CSRF_COOKIE}=([^;]*)`));
  return m ? decodeURIComponent(m[1] ?? '') : '';
}

export class BffError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function bff<T>(
  path: string,
  init: {
    method?: string;
    json?: unknown;
    form?: FormData;
    base?: '/bff' | '/bff-admin';
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json', [CSRF_HEADER]: csrf() };
  let body: BodyInit | undefined;
  if (init.json !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(init.json);
  } else if (init.form) body = init.form;
  const res = await fetch(`${init.base ?? '/bff'}${path}`, {
    method: init.method ?? (body ? 'POST' : 'GET'),
    headers,
    body,
    credentials: 'same-origin',
    signal: init.signal,
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new BffError(res.status, e.code ?? 'ERROR', e.message ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่');
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Verifier calls go through /bff-admin (admin cookie, admin/* paths only). */
export const adminBff = <T>(path: string, init: { method?: string; json?: unknown } = {}) =>
  bff<T>(path, { ...init, base: '/bff-admin' });
