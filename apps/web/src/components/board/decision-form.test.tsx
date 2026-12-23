import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const adminBff = vi.hoisted(() => vi.fn());
vi.mock('@/lib/bff-client', async (orig) => ({
  ...(await orig<typeof import('@/lib/bff-client')>()),
  adminBff,
}));

import { BffError } from '@/lib/bff-client';
import { DecisionForm } from './decision-form';

const props = { id: 'p1', version: 3, state: 'WAITING' as const, after: '/admin/board?tab=review' };
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('อนุมัติ · ขอให้แก้ · ซ่อน', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('approves without a note', async () => {
    render(<DecisionForm {...props} />);
    press('อนุมัติ');
    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith(props.after));
    expect(adminBff).toHaveBeenCalledWith('/admin/board/posts/p1/decision', {
      json: { decision: 'APPROVE', note: undefined, version: 3 },
    });
  });
  it.each([
    ['ขอให้แก้', 'REQUEST_CHANGES'],
    ['ซ่อน', 'HIDE'],
  ])('%s needs a reason for the poster', async (name, decision) => {
    render(<DecisionForm {...props} />);
    press(name);
    expect(screen.getByRole('alert').textContent).toBeTruthy();
    expect(adminBff).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' [เหตุผล] ' } });
    press(name);
    await vi.waitFor(() =>
      expect(adminBff).toHaveBeenCalledWith('/admin/board/posts/p1/decision', {
        json: { decision, note: '[เหตุผล]', version: 3 },
      }),
    );
  });
  it('shows what stands there now when somebody was faster', async () => {
    adminBff.mockRejectedValue(new BffError(409, 'CONFLICT', 'เนื้อหาเปลี่ยนไปแล้ว'));
    render(<DecisionForm {...props} />);
    press('อนุมัติ');
    await screen.findByRole('alert');
    expect(router.refresh).toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
  it('does not offer what is already so', () => {
    const off = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name }).disabled;
    const { rerender } = render(<DecisionForm {...props} state="APPROVED" />);
    expect([off('อนุมัติ'), off('ซ่อน')]).toEqual([true, false]);
    rerender(<DecisionForm {...props} state="HIDDEN" />);
    expect([off('อนุมัติ'), off('ซ่อน')]).toEqual([false, true]);
    // hidden while a report is open: pressing again settles it
    rerender(<DecisionForm {...props} state="TEMP_HIDDEN" />);
    expect([off('อนุมัติ'), off('ซ่อน')]).toEqual([false, false]);
    expect(screen.getByText(/กดซ่อนอีกครั้ง/)).toBeTruthy();
  });
});
