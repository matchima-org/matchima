import { assertNotProduction } from '@matchima/shared';
import type { SlipReading } from '../../domain/slip-checks';

/**
 * Reads a transfer slip. Provider not chosen yet (CLAUDE.md §6 — ask PO); implementations are swappable.
 * The verifier only *reads*; matching against the Need happens in domain/slip-checks.ts.
 */
export interface SlipVerifier {
  readonly name: string;
  /** `hint` is only used by the fake; real providers read everything from the image. */
  read(image: Buffer, filename: string, hint?: { expectedAccount: string }): Promise<SlipReading>;
}
export const SLIP_VERIFIER = Symbol('SLIP_VERIFIER');

/**
 * Fake for local/demo/tests. Reads values from the file name, e.g.
 *   slip_amt-300.00_ref-ABC123_acc-7890.jpg   → 300 baht, ref ABC123, receiver account …7890
 * Missing `amt` → unreadable (goes to the manual review queue). Missing `acc` → assumes the expected receiver (hint).
 * Refuses to read when NODE_ENV=production (a fake must never confirm real money).
 */
export class FakeSlipVerifier implements SlipVerifier {
  readonly name = 'fake';
  async read(
    _image: Buffer,
    filename: string,
    hint?: { expectedAccount: string },
  ): Promise<SlipReading> {
    assertNotProduction('FakeSlipVerifier');
    const amt = /amt-(\d+(?:\.\d{1,2})?)/i.exec(filename)?.[1];
    const ref = /ref-([A-Za-z0-9]{4,40})/i.exec(filename)?.[1] ?? null;
    const acc = /acc-(\d{4,15})/i.exec(filename)?.[1] ?? null;
    if (!amt)
      return {
        readable: false,
        amountSatang: null,
        receiverAccount: null,
        receiverName: null,
        transRef: ref,
        transferredAt: null,
      };
    const [b, s = ''] = amt.split('.');
    return {
      readable: true,
      amountSatang: Number(b) * 100 + Number(s.padEnd(2, '0')),
      receiverAccount: acc ?? hint?.expectedAccount ?? null,
      receiverName: null,
      transRef: ref,
      // No date on fake slips: the date check is covered by domain tests.
      transferredAt: null,
    };
  }
}
