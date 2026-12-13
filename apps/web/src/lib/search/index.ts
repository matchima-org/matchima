import 'server-only';
import { corpus } from '../corpus';
import { ArnonCorpusConnector } from '../corpus/arnon';
import { ArnonSearchProvider } from './arnon';
import { FakeSearchProvider } from './fake';
import type { SearchProvider } from './types';

export * from './types';
let provider: SearchProvider | null = null;
export const searchProvider = () => {
  if (provider) return provider;
  const c = corpus();
  provider =
    c instanceof ArnonCorpusConnector ? new ArnonSearchProvider(c) : new FakeSearchProvider();
  return provider;
};
