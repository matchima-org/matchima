/**
 * Every stand-in for a service the PO has not chosen yet (slip reader, arnon.online corpus, AI, search, support
 * payments…) calls this before doing anything. In production it throws, so a fake can never answer real users.
 */
export class FakeInProductionError extends Error {
  constructor(readonly fake: string) {
    super(`${fake} is a development fake and is disabled in production`);
    this.name = 'FakeInProductionError';
  }
}

/** shared has no Node types; read NODE_ENV without them (Next inlines it, Node has it on process.env). */
const currentNodeEnv = (): string | undefined =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.NODE_ENV;

export function assertNotProduction(
  fake: string,
  nodeEnv: string | undefined = currentNodeEnv(),
): void {
  if (nodeEnv === 'production') throw new FakeInProductionError(fake);
}
