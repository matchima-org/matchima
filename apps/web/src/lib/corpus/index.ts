import 'server-only';
import { FakeCorpusConnector } from './fake';
import type { CorpusConnector } from './types';

export * from './types';

/**
 * The one connector the site uses. Only the fake exists until the PO agrees the arnon.online contract
 * (DECISIONS MO-4-1). A real connector must implement CorpusConnector and keep source + edition on every text.
 */
let instance: CorpusConnector | null = null;
export function corpus(): CorpusConnector {
  instance ??= new FakeCorpusConnector();
  return instance;
}
