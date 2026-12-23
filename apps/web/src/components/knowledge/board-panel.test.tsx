import type { BoardReaderView, BoardThreadCard } from '@matchima/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

import { FakeCorpusConnector } from '@/lib/corpus/fake';
import { BoardPanel } from './board-panel';
import { BoardPanelLink, OpenBoardPanel } from './reader-board';

const PATH = 'sutta/s1/s1-2';
const card = (over: Partial<BoardThreadCard> = {}): BoardThreadCard =>
  ({
    id: 't1',
    room: 'TEXT',
    title: '[หัวข้อกระทู้]',
    excerpt: '[ข้อความ]',
    author: '[ชื่อที่แสดง]',
    at: new Date(Date.now() - 3 * 3600_000).toISOString(),
    replies: 2,
    media: { images: 3, audio: true, audioSec: 12, video: false },
    tags: [],
    pending: false,
    ...over,
  }) as BoardThreadCard;
const panel = async (view: Partial<BoardReaderView> = {}) => {
  const r = await new FakeCorpusConnector().read(PATH);
  if (!r.ok) throw new Error('the sample corpus is up');
  return render(
    <BoardPanel
      doc={r.value}
      path={PATH}
      view={{ total: 1, items: [card()], readerDelayHours: 48, ...view }}
    />,
  );
};

describe('"กระทู้ที่อ้างข้อนี้" in the reading room (owner decision 10)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    document.body.innerHTML = '';
  });

  it('says whose words these are, and links to each thread', async () => {
    await panel();
    expect(
      screen.getByText('กระทู้ด้านล่างเป็นข้อเขียนของสมาชิก ไม่ใช่ตัวบท และไม่ใช่คำอธิบายของ Matchima.org'),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: '[หัวข้อกระทู้]' }).getAttribute('href')).toBe(
      '/pativedha/board/t/t1',
    );
    expect(screen.getByText(/ตอบ ๒/).textContent).toContain('๓ ชั่วโมงที่แล้ว');
    for (const chip of ['สนทนาตัวบท', 'รูป ๓', 'เสียง']) expect(screen.getByText(chip)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'ดูทั้งหมดในลานสนทนา' }).getAttribute('href')).toBe(
      `/pativedha/board?sutta=${encodeURIComponent(PATH)}`,
    );
  });
  it('states the rule with the delay this server uses, or approval alone', async () => {
    await panel();
    expect(screen.getByText(/๒ วัน/)).toBeTruthy();
    cleanup();
    await panel({ readerDelayHours: 36 });
    expect(screen.getByText(/๓๖ ชั่วโมง/)).toBeTruthy();
    cleanup();
    const { container } = await panel({ readerDelayHours: null });
    expect(container.textContent).toContain('ผู้ตรวจอนุมัติ');
    expect(container.textContent).not.toMatch(/\[ระยะเวลา\]|๐ ชั่วโมง/);
  });
  it('"ตั้งกระทู้อ้างข้อนี้" takes the item on the screen along', async () => {
    const text = document.createElement('div');
    text.id = 'reader-body';
    for (const [n, top] of [
      ['๑', -900],
      ['๒', 100],
      ['๓', 5000],
    ] as const) {
      const p = document.createElement('p');
      p.id = `p${n}`;
      p.getBoundingClientRect = () => ({ top }) as DOMRect;
      text.append(p);
    }
    document.body.append(text);
    await panel();
    const link = screen.getByRole('link', { name: 'ตั้งกระทู้อ้างข้อนี้' });
    expect(link.getAttribute('href')).toBe(
      `/pativedha/board/new?ref=${encodeURIComponent(PATH)}&ed=main`,
    );
    fireEvent.click(link);
    expect(push).toHaveBeenCalledWith(
      `/pativedha/board/new?ref=${encodeURIComponent(PATH)}&ed=main&n=2`,
    );
  });
  it('the row in the อ้างอิง panel opens it', () => {
    const open = vi.fn();
    render(
      <OpenBoardPanel.Provider value={open}>
        <BoardPanelLink total={12} />
      </OpenBoardPanel.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /กระทู้ที่อ้างข้อนี้ในลานสนทนา · ๑๒/ }));
    expect(open).toHaveBeenCalled();
  });
});
