import 'server-only';
import { FakeSearchProvider } from './fake';
import type { SearchProvider } from './types';

export * from './types';
let provider: SearchProvider | null = null;
export const searchProvider = () => (provider ??= new FakeSearchProvider());
