import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { isIP } from 'node:net';

/**
 * A visitor's questions are counted per device and per address, as the boards say ("นับต่ออุปกรณ์และ IP":
 * AskDeskHome, OnlineAskQuota; owner 2026-12-24, MO-6-3). The address is never kept: a count sits under a hash
 * salted with a value that lives only in this process, in memory, and the whole table goes when the day changes.
 * Many people can share one address (a phone network, an office), so the address has its own, larger, limit.
 * This is the interim counter of the fake provider: with a real one the count moves to the api.
 */
export const VISITOR_ADDRESS_DAILY = 30;
/** Past this many addresses in one day no new one is counted (memory guard); the device count still applies. */
const MAX_ADDRESSES = 100_000;

const SALT = randomBytes(16);
const counts = new Map<string, number>();
let countsDay = '';

/** First four groups of an IPv6 address: one home or phone gets a whole /64, so the prefix is what is counted. */
function v6Prefix(ip: string): string {
  const [head = '', tail = ''] = ip.split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const full = ip.includes('::')
    ? [...h, ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t]
    : h;
  return full
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, '').toLowerCase())
    .join(':');
}

/**
 * The address a visitor's request came from: the first entry of X-Forwarded-For, which the site's proxy sets itself.
 * null = unknown or this machine (development, tests, health checks): such a request is counted per device only.
 */
export function visitorAddress(h: { get(name: string): string | null }): string | null {
  let ip = (h.get('x-forwarded-for') ?? '').split(',')[0]!.trim();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) ip = mapped[1]!;
  const v = isIP(ip);
  if (v === 4) return ip.startsWith('127.') ? null : ip;
  if (v === 6) return v6Prefix(ip) === '0:0:0:0' ? null : `${v6Prefix(ip)}::/64`;
  return null;
}

const key = (address: string) => createHash('sha256').update(SALT).update(address).digest('hex');

function table(day: string) {
  if (countsDay !== day) {
    counts.clear();
    countsDay = day;
  }
  return counts;
}

/** Questions asked from this address on `day`. */
export const addressUsed = (address: string, day: string) => table(day).get(key(address)) ?? 0;

/** Count one more question for this address on `day`. */
export function addressCount(address: string, day: string) {
  const t = table(day);
  const k = key(address);
  const n = t.get(k);
  if (n === undefined && t.size >= MAX_ADDRESSES) return;
  t.set(k, (n ?? 0) + 1);
}
