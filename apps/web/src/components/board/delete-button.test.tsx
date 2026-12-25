import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { board as t } from '@/i18n/th-board';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
const bff = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@/lib/bff-client', async (orig) => ({
  ...(await orig<typeof import('@/lib/bff-client')>()),
  bff,
}));

import { DeleteButton } from './delete-button';

const button = (name: string) => screen.getByRole('button', { name });

describe('DeleteButton', () => {
  afterEach(cleanup);

  it('deletes after a question, and leaves the focus where it was when the answer is no', async () => {
    render(<DeleteButton path="/board/posts/p1" label="ลบกระทู้" ask="ลบแล้วกู้คืนไม่ได้" />);
    fireEvent.click(button('ลบกระทู้'));
    expect(document.activeElement).toBe(button(t.mine.deleteYes));
    fireEvent.click(button(t.mine.deleteNo));
    expect(document.activeElement).toBe(button('ลบกระทู้'));
    expect(bff).not.toHaveBeenCalled();

    fireEvent.click(button('ลบกระทู้'));
    fireEvent.click(button(t.mine.deleteYes));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(bff).toHaveBeenCalledExactlyOnceWith('/board/posts/p1', { method: 'DELETE' });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('leaves the focus in the content of the page when what was deleted is gone', async () => {
    render(
      <main>
        <DeleteButton path="/board/posts/p2/save" label="เลิกบันทึก" ask={null} />
      </main>,
    );
    button('เลิกบันทึก').focus();
    fireEvent.click(button('เลิกบันทึก'));
    await waitFor(() => expect(screen.queryByRole('button')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });
});
