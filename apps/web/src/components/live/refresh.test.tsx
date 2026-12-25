import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

import { Refresh } from './refresh';

/** What the api answers, look after look. */
let answers: (() => Response)[];
beforeEach(() => {
  vi.useFakeTimers();
  answers = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve((answers.shift() ?? (() => Response.json({ status: 'SCHEDULED' })))()),
    ),
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const look = () => vi.advanceTimersByTimeAsync(30_000);
const gone = () => Response.json({ code: 'NOT_FOUND', message: 'ไม่พบห้องนี้' }, { status: 404 });

describe('a page that waits for a room', () => {
  it('is drawn again when the room changed, and left alone while it did not', async () => {
    render(<Refresh path="/live/rooms/r1" />);
    await look();
    expect(refresh).toHaveBeenCalledTimes(1);
    await look();
    expect(refresh).toHaveBeenCalledTimes(1);
    answers.push(() => Response.json({ status: 'LIVE' }));
    await look();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  // PO 2026-12-25 (MO-13-7): a cancelled room is off the web at once
  it('is drawn again, once, when the room is gone: a cancelled room does not stay on a page that was open', async () => {
    render(<Refresh path="/live/rooms/r1" />);
    await look();
    expect(refresh).toHaveBeenCalledTimes(1);
    answers.push(gone, gone);
    await look();
    expect(refresh).toHaveBeenCalledTimes(2);
    await look();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('keeps the page as it is when the api cannot be reached, and looks again', async () => {
    render(<Refresh path="/live/rooms/r1" />);
    await look();
    answers.push(() => Response.json({ code: 'UNAVAILABLE' }, { status: 503 }));
    await look();
    expect(refresh).toHaveBeenCalledTimes(1);
    await look();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
