import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
const bff = vi.hoisted(() => vi.fn());
vi.mock('@/lib/bff-client', async (orig) => ({
  ...(await orig<typeof import('@/lib/bff-client')>()),
  bff,
}));

import { PostActions } from './post-actions';

const base = {
  id: 'p1',
  threadId: 't1',
  kind: 'THREAD' as const,
  member: true,
  mine: false,
  anumodana: false,
  reported: false,
};
const buttons = () => screen.queryAllByRole('button').map((b) => b.textContent);

describe('buttons under a thread and a reply', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('a visitor may only copy the address (owner decisions 1 and 18)', () => {
    render(<PostActions {...base} member={false} />);
    expect(buttons()).toEqual(['คัดลอกลิงก์']);
    cleanup();
    render(<PostActions {...base} member={false} kind="REPLY" />);
    expect(buttons()).toEqual([]);
  });
  it('a member gets all of them, but not on their own words', () => {
    render(<PostActions {...base} />);
    expect(buttons()).toEqual(['อนุโมทนา', 'บันทึก', 'คัดลอกลิงก์', 'แจ้งตรวจสอบ']);
    cleanup();
    render(<PostActions {...base} mine />);
    expect(buttons()).toEqual(['บันทึก', 'คัดลอกลิงก์']);
  });
  it('อนุโมทนา goes on and off and never shows a number (owner decision 8)', async () => {
    bff.mockResolvedValueOnce({ on: true }).mockResolvedValueOnce({ on: false });
    const { container } = render(<PostActions {...base} kind="REPLY" />);
    const b = screen.getByRole('button', { name: 'อนุโมทนา' });
    fireEvent.click(b);
    await vi.waitFor(() => expect(b.getAttribute('aria-pressed')).toBe('true'));
    expect(container.textContent).not.toMatch(/[0-9๐-๙]/);
    fireEvent.click(b);
    await vi.waitFor(() => expect(b.getAttribute('aria-pressed')).toBe('false'));
    expect(bff.mock.calls.map((c) => [c[0], c[1].method])).toEqual([
      ['/board/posts/p1/anumodana', 'POST'],
      ['/board/posts/p1/anumodana', 'DELETE'],
    ]);
  });
  it('แจ้งตรวจสอบ offers the five reasons, needs one, and shows the hotlines', async () => {
    render(<PostActions {...base} />);
    fireEvent.click(screen.getByRole('button', { name: 'แจ้งตรวจสอบ' }));
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('link', { name: '1323' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '1669' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'ส่งเรื่องให้ทีมงาน' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(bff).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('radio')[1]!);
    fireEvent.click(screen.getByRole('button', { name: 'ส่งเรื่องให้ทีมงาน' }));
    await vi.waitFor(() =>
      expect(bff).toHaveBeenCalledWith('/board/posts/p1/report', {
        json: { reason: 'HEALTH_ADVICE' },
      }),
    );
    // the window closes, and the same member cannot send it twice
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(buttons()).not.toContain('แจ้งตรวจสอบ');
    // the line that says so has the focus: the button it replaced is gone
    const said = screen.getByRole('status');
    expect(said.textContent).toBe('ส่งเรื่องให้ทีมงานแล้ว');
    await vi.waitFor(() => expect(document.activeElement).toBe(said));
  });
});
