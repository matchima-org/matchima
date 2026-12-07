import 'server-only';
import { cookies } from 'next/headers';
import { CSRF } from './session';

export async function csrfToken() {
  return (await cookies()).get(CSRF)?.value ?? '';
}
