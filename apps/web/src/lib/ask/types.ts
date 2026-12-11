/**
 * Ask AI (work order step 6). The provider is not chosen: the site talks to `AskProvider` and runs
 * FakeAskProvider (no network, no keys). The rules every provider must obey live in `policy.ts`, not in the fake.
 */
export interface Citation {
  title: string;
  volume?: number;
  para: string;
  edition: string;
  corpus: 'arnon.online';
  /** Reader path under /knowledge/tipitaka/. */
  path: string;
  quote: string;
}

export type AskResult =
  | { kind: 'answer'; text: string; citations: Citation[] }
  /** Not enough text to answer: say so, never guess. */
  | { kind: 'no_evidence' }
  /** Health / mental-health question: refuse and show the hotlines. */
  | { kind: 'health' }
  /** "Have I / has X attained…": the site never assesses anyone. */
  | { kind: 'attainment' }
  | { kind: 'quota'; limit: number };

export type ProviderResult = Extract<AskResult, { kind: 'answer' | 'no_evidence' }>;

export interface AskProvider {
  readonly name: string;
  answer(question: string): Promise<ProviderResult>;
}
