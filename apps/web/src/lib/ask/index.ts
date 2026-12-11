import 'server-only';
import { FakeAskProvider } from './fake';
import { enforceCitations, MAX_QUESTION, screenQuestion } from './policy';
import type { AskProvider, AskResult } from './types';

export * from './types';
export { MEMBER_DAILY, VISITOR_DAILY } from './policy';

let provider: AskProvider | null = null;
const current = () => (provider ??= new FakeAskProvider());

/** The only way pages ask a question: policy first, provider second, citations enforced last. */
export async function ask(question: string): Promise<AskResult> {
  const q = question.trim().slice(0, MAX_QUESTION);
  if (!q) return { kind: 'no_evidence' };
  return screenQuestion(q) ?? enforceCitations(await current().answer(q));
}
