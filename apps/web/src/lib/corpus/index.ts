import 'server-only';
import { makeConnector } from './select';
import type { CorpusConnector } from './types';

export * from './types';
export { makeConnector } from './select';

/**
 * The one connector the site uses. CORPUS_PROVIDER=arnon reads the arnon.online knowledge API at KNOWLEDGE_API_URL
 * (read-only, DECISIONS MO-4-1a); anything else is the fake (sample text, refused in production outside preview).
 */
let instance: CorpusConnector | null = null;
export function corpus(): CorpusConnector {
  instance ??= makeConnector(process.env);
  return instance;
}

/** Sample data is labelled on every page it reaches; real text is not. */
export const isSampleCorpus = () => corpus().name === 'fake';
