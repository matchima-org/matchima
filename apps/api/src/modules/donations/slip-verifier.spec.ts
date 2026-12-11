import { FakeInProductionError } from '@matchima/shared';
import { FakeSlipVerifier } from './slip-verifier';

describe('FakeSlipVerifier', () => {
  const env = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = env;
  });

  it('reads amount and ref from the file name outside production', async () => {
    const r = await new FakeSlipVerifier().read(Buffer.alloc(0), 'slip_amt-300.50_ref-ABC123.png');
    expect(r).toMatchObject({ readable: true, amountSatang: 30_050, transRef: 'ABC123' });
  });

  it('refuses to run in production', async () => {
    process.env.NODE_ENV = 'production';
    await expect(
      new FakeSlipVerifier().read(Buffer.alloc(0), 'slip_amt-300.00.png'),
    ).rejects.toBeInstanceOf(FakeInProductionError);
  });
});
