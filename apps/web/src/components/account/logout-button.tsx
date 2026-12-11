import { account } from '@/i18n/th-account';
import { csrfToken } from '@/lib/csrf';

/** Sign-out (POST /auth/logout with the CSRF token), shown on /me and /me/account. */
export async function LogoutButton() {
  const csrf = await csrfToken();
  return (
    <form action="/auth/logout" method="post">
      <input type="hidden" name="csrf" value={csrf} />
      <button className="inline-flex min-h-touch items-center rounded-full border border-border bg-surface px-5 font-semibold text-ink">
        {account.me.logout}
      </button>
    </form>
  );
}
