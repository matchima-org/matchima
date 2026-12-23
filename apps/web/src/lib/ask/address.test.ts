import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { addressCount, addressUsed, visitorAddress, VISITOR_ADDRESS_DAILY } from './address';

const from = (xff: string | null) => visitorAddress({ get: () => xff });

describe('visitorAddress', () => {
  it('takes the first entry of X-Forwarded-For', () => {
    expect(from('203.0.113.7')).toBe('203.0.113.7');
    expect(from('203.0.113.7, 10.0.0.2')).toBe('203.0.113.7');
    expect(from(' 198.51.100.4 ,203.0.113.7')).toBe('198.51.100.4');
  });

  it('reads an IPv4 address written as IPv6', () => {
    expect(from('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });

  it('counts an IPv6 home or phone by its /64 prefix', () => {
    expect(from('2001:db8:12:3400:a:b:c:d')).toBe('2001:db8:12:3400::/64');
    expect(from('2001:db8:12:3400::1')).toBe('2001:db8:12:3400::/64');
    expect(from('2001:0DB8:0012:3400:ffff:ffff:ffff:ffff')).toBe('2001:db8:12:3400::/64');
    expect(from('2001:db8::1')).toBe('2001:db8:0:0::/64');
  });

  it('has no address for this machine, a missing header or anything that is not an address', () => {
    for (const x of [
      null,
      '',
      '127.0.0.1',
      '127.8.9.1',
      '::1',
      '::ffff:127.0.0.1',
      'unknown',
      '1.2.3',
      'a, 203.0.113.7',
    ])
      expect(from(x)).toBeNull();
  });
});

describe('address count', () => {
  it('counts each address by itself and starts again when the day changes', () => {
    expect(addressUsed('203.0.113.7', '2026-12-24')).toBe(0);
    addressCount('203.0.113.7', '2026-12-24');
    addressCount('203.0.113.7', '2026-12-24');
    addressCount('198.51.100.4', '2026-12-24');
    expect(addressUsed('203.0.113.7', '2026-12-24')).toBe(2);
    expect(addressUsed('198.51.100.4', '2026-12-24')).toBe(1);
    expect(addressUsed('203.0.113.7', '2026-12-25')).toBe(0);
    expect(addressUsed('198.51.100.4', '2026-12-25')).toBe(0);
  });

  it('gives an address more questions than one device, because people share addresses', () => {
    expect(VISITOR_ADDRESS_DAILY).toBeGreaterThan(3);
  });
});
