import { ArnonCorpusConnector } from './arnon';
import { FakeCorpusConnector } from './fake';
import type { CorpusConnector } from './types';

/** CORPUS_PROVIDER=arnon: the arnon.online knowledge API at KNOWLEDGE_API_URL (read-only, MO-4-1a). Else the fake. */
export function makeConnector(env: Record<string, string | undefined>): CorpusConnector {
  if (env.CORPUS_PROVIDER === 'arnon') {
    if (!env.KNOWLEDGE_API_URL) throw new Error('CORPUS_PROVIDER=arnon needs KNOWLEDGE_API_URL');
    return new ArnonCorpusConnector(env.KNOWLEDGE_API_URL);
  }
  return new FakeCorpusConnector();
}
