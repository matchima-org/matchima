import { ArnonCorpusConnector } from './arnon';
import { FakeCorpusConnector } from './fake';
import type { CorpusConnector } from './types';

/** Every provider but a real one is the fake: the site then reads sample text. The one rule, for makeConnector too. */
export const sampleCorpus = (env: Record<string, string | undefined>): boolean =>
  env.CORPUS_PROVIDER !== 'arnon';

/** CORPUS_PROVIDER=arnon: the arnon.online knowledge API at KNOWLEDGE_API_URL (read-only, MO-4-1a). Else the fake. */
export function makeConnector(env: Record<string, string | undefined>): CorpusConnector {
  if (!sampleCorpus(env)) {
    if (!env.KNOWLEDGE_API_URL) throw new Error('CORPUS_PROVIDER=arnon needs KNOWLEDGE_API_URL');
    return new ArnonCorpusConnector(env.KNOWLEDGE_API_URL);
  }
  return new FakeCorpusConnector();
}
