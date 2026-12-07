import { describe, expect, it } from 'vitest';
import { stage } from './liff-needs';

const base = { submitted: false, lastAbbotDecision: null, proofCount: 0 };

describe('LIFF need stage', () => {
  it('maps the state machine to what the writer sees', () => {
    expect(stage({ ...base, status: 'DRAFT' })).toBe('draft');
    expect(stage({ ...base, status: 'DRAFT', submitted: true })).toBe('endorse');
    expect(
      stage({ ...base, status: 'DRAFT', lastAbbotDecision: { decision: 'RETURN', note: 'x' } }),
    ).toBe('changes');
    expect(stage({ ...base, status: 'ENDORSED' })).toBe('review');
    expect(stage({ ...base, status: 'CHANGES_REQUESTED' })).toBe('changes');
    expect(stage({ ...base, status: 'OPEN' })).toBe('open');
    expect(stage({ ...base, status: 'FUNDED' })).toBe('proof');
    expect(stage({ ...base, status: 'FUNDED', proofCount: 1 })).toBe('review');
    expect(stage({ ...base, status: 'CLOSED' })).toBe('closed');
    expect(stage({ ...base, status: 'REJECTED' })).toBe('rejected');
  });
});
