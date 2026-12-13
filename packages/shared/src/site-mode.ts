/**
 * SITE_MODE (DECISIONS MO-9-2). `live` (default) = the normal site. `preview` = matchima.org shown before the real
 * providers exist: pages are read-only, sign-in, giving, slips and every write are closed, every page says it is a
 * preview, and search engines are told not to index it. Read by the api env check and by the web app.
 */
export const SITE_MODES = ['live', 'preview'] as const;
export type SiteMode = (typeof SITE_MODES)[number];

export class InvalidSiteModeError extends Error {
  constructor(value: string) {
    super(`SITE_MODE must be one of ${SITE_MODES.join(', ')} (got "${value}")`);
    this.name = 'InvalidSiteModeError';
  }
}

/** Unset or empty = live. Anything else that is not a known mode throws, so a typo never opens the site. */
export function parseSiteMode(value: string | undefined): SiteMode {
  if (value === undefined || value === '') return 'live';
  if ((SITE_MODES as readonly string[]).includes(value)) return value as SiteMode;
  throw new InvalidSiteModeError(value);
}

/** shared has no Node types; read the env without them. Not inlined by bundlers, so it is read at runtime. */
export const readProcessEnv = (key: string): string | undefined =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[key];

export const currentSiteMode = (): SiteMode => parseSiteMode(readProcessEnv('SITE_MODE'));
