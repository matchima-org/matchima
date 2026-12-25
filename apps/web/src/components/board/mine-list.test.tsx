import type { BoardMineItem, BoardNoticeView } from '@matchima/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { board as t } from '@/i18n/th-board';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined }) }));

import { MineItem, Notice } from './mine-list';

const reply: BoardMineItem = {
  id: 'r1',
  kind: 'REPLY',
  threadId: 't1',
  status: 'PUBLISHED',
  room: 'PRACTICE',
  title: '[หัวข้อกระทู้]',
  excerpt: '[ข้อความ]',
  at: '2026-12-24T03:00:00.000Z',
  hasMedia: false,
  reviewNote: null,
  open: true,
};
const notice: BoardNoticeView = {
  id: 'n1',
  kind: 'ANUMODANA',
  postKind: 'REPLY',
  threadId: 't1',
  title: '[หัวข้อกระทู้]',
  detail: null,
  temporary: false,
  at: '2026-12-24T03:00:00.000Z',
  read: false,
};

describe('กระทู้ของฉัน', () => {
  afterEach(cleanup);

  it('a reply stands under the title of its thread and opens it', () => {
    render(<MineItem p={reply} />);
    expect(screen.getByRole('heading').textContent).toBe('[หัวข้อกระทู้]');
    expect(screen.getByRole('link', { name: t.mine.open }).getAttribute('href')).toBe(
      '/pativedha/board/t/t1#r-r1',
    );
  });

  it('a reply in a thread that is off the site shows no title of it and no way in, only the reply itself', () => {
    render(<MineItem p={{ ...reply, title: '', open: false }} />);
    expect(screen.getByRole('heading').textContent).toBe(t.mine.threadOff);
    expect(screen.getByText('[ข้อความ]')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    // what is one's own can still be deleted
    expect(screen.getByRole('button', { name: /ลบ/ })).toBeTruthy();
  });

  it('a notice about such a reply says the same in the place of the title', () => {
    render(
      <ul>
        <Notice n={{ ...notice, title: '', threadId: null }} />
      </ul>,
    );
    expect(screen.getByTestId('notice').textContent).toContain(t.mine.threadOff);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
