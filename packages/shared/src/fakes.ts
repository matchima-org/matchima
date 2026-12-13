import { currentSiteMode, readProcessEnv, type SiteMode } from './site-mode';

/**
 * Every stand-in for a service the PO has not chosen yet (slip reader, arnon.online corpus, AI, search, support
 * payments…) calls one of the guards below before doing anything, so a fake can never answer real users.
 */
export class FakeInProductionError extends Error {
  constructor(readonly fake: string) {
    super(`${fake} is a development fake and is disabled in production`);
    this.name = 'FakeInProductionError';
  }
}

const currentNodeEnv = (): string | undefined => readProcessEnv('NODE_ENV');

/**
 * For fakes that touch money, identity or user data (slip reader, support receiver…): refused in production in
 * every SITE_MODE, preview included.
 */
export function assertNotProduction(
  fake: string,
  nodeEnv: string | undefined = currentNodeEnv(),
): void {
  if (nodeEnv === 'production') throw new FakeInProductionError(fake);
}

/**
 * For read-only sample-content fakes only (corpus, ask, search; DECISIONS MO-9-2): refused in production unless
 * SITE_MODE=preview, where every page says the content is a sample and nothing is written.
 */
export function assertContentFakeAllowed(
  fake: string,
  nodeEnv: string | undefined = currentNodeEnv(),
  siteMode: SiteMode = currentSiteMode(),
): void {
  if (nodeEnv === 'production' && siteMode !== 'preview') throw new FakeInProductionError(fake);
}
