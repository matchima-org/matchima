import type { LiveRoomCard } from '@matchima/shared';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live as t } from '@/i18n/th-live';

vi.mock('server-only', () => ({}));
import { EndedRoom } from './ended';
import { OpenedForMe } from './opened';
import { RoomCard as Card } from './room-card';

const tag = {
  label: '[ชื่อพระสูตร] ๙/๓',
  path: 'sutta/s1/s1-1',
  edition: 'main',
  n: 3,
  title: '[ชื่อพระสูตร]',
  ref: '๙/๓',
  pitaka: 'พระสุตตันตปิฎก',
  editionName: '[ฉบับหลัก]',
};
const room: LiveRoomCard = {
  id: 'r1',
  title: '[หัวข้อห้อง]',
  room: 'TEXT',
  status: 'SCHEDULED',
  startsAt: '2026-12-26T12:30:00.000Z',
  openedAt: null,
  endedAt: null,
  tags: [tag],
  hosts: ['[ชื่อผู้ดูแลห้อง]'],
  faces: ['ช'],
  speakers: 0,
  listeners: 0,
  full: null,
  shut: false,
  invited: 2,
  reminder: null,
  canOpen: false,
};
const draw = (over: Partial<LiveRoomCard> = {}, member = true) =>
  render(
    <ul>
      <Card room={{ ...room, ...over }} member={member} />
    </ul>,
  );
const links = () =>
  screen.getAllByRole('link').map((x) => [x.textContent, x.getAttribute('href')] as const);
const text = () => screen.getByTestId('room-card').textContent;

describe('one room in the list', () => {
  const asked: { url: string; body: unknown }[] = [];
  let answer: () => Response;
  beforeEach(() => {
    asked.length = 0;
    answer = () => Response.json({ reminder: { line: false } });
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => {
        asked.push({ url, body: JSON.parse(String(init.body)) });
        return Promise.resolve(answer());
      }),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('planned: when, who hosts it, how many speakers are invited, and the way to its text', () => {
    draw();
    expect(text()).toContain('๑๙:๓๐ น.');
    expect(text()).toContain(`${t.host('[ชื่อผู้ดูแลห้อง]')} · ${t.invited('๒')}`);
    expect(text()).not.toContain(t.chip.live);
    expect(links()).toEqual([
      ['[หัวข้อห้อง]', '/pativedha/live/r1'],
      ['@[ชื่อพระสูตร]', '/knowledge/tipitaka/sutta/s1/s1-1?ed=main#p๓'],
    ]);
  });

  it('open: how many speak and listen, as numbers and nothing more', () => {
    draw({ status: 'LIVE', speakers: 3, listeners: 24 });
    expect(text()).toContain(t.chip.live);
    expect(text()).toContain(`${t.speakers('๓')}· ${t.listening('๒๔')}`);
    expect(text()).toContain(t.enter);
    expect(screen.queryByText(t.remind.ask)).toBeNull();
  });

  // PO 2026-12-25, MO-13-19 (MC-Live, MC-Live-M)
  it('full: says so, how many of how many, and a button that cannot be pressed', () => {
    draw({
      status: 'LIVE',
      speakers: 1,
      listeners: 3,
      full: { listening: 2, max: 2 },
      shut: true,
    });
    expect(text()).toContain('ห้องเต็ม');
    expect(text()).toContain('กำลังฟัง ๒ จาก ๒');
    const door = screen.getByRole<HTMLButtonElement>('button', {
      name: 'ห้องเต็ม · ลองใหม่ภายหลัง',
    });
    expect(door.disabled).toBe(true);
    expect(screen.queryByText(t.enter)).toBeNull();
    expect(text()).not.toMatch(/คิว/);
  });

  it('full, for someone who would be let in anyway: the way in stays', () => {
    draw({ status: 'LIVE', listeners: 2, full: { listening: 2, max: 2 }, shut: false });
    expect(text()).toContain('กำลังฟัง ๒ จาก ๒');
    expect(text()).toContain(t.enter);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says so when nobody hosts it any more', () => {
    draw({ hosts: [] });
    expect(text()).toContain(t.host(t.admin.noHost));
  });

  it('a visitor signs in to be told, and comes back to the list', () => {
    draw({}, false);
    expect(links().at(-1)).toEqual([
      `${t.remind.ask} [หัวข้อห้อง]`,
      '/login?next=%2Fpativedha%2Flive',
    ]);
    expect(asked).toEqual([]);
  });

  it('a member is told on the web, and on LINE only after switching that on', async () => {
    draw();
    fireEvent.click(screen.getByRole('button', { name: `${t.remind.ask} [หัวข้อห้อง]` }));
    const line = await screen.findByLabelText<HTMLInputElement>(t.remind.line);
    expect(asked).toEqual([{ url: '/bff/live/rooms/r1/remind', body: { on: true, line: false } }]);
    expect(line.checked).toBe(false);
    // the words of the consent wait for the lawyer and stand right there
    expect(text()).toMatch(/\[ถ้อยคำยินยอมรับข้อความทาง LINE/);
    answer = () => Response.json({ reminder: { line: true } });
    fireEvent.click(line);
    // ticked at once, and still ticked when it has been saved
    expect(line.checked).toBe(true);
    await waitFor(() => expect(line.disabled).toBe(false));
    expect(line.checked).toBe(true);
    expect(asked[1]?.body).toEqual({ on: true, line: true });
    answer = () => Response.json({ reminder: null });
    fireEvent.click(screen.getByRole('button', { name: `${t.remind.off} [หัวข้อห้อง]` }));
    await screen.findByRole('button', { name: `${t.remind.ask} [หัวข้อห้อง]` });
    expect(asked[2]?.body).toEqual({ on: false, line: false });
  });

  it('keeps LINE off and says why when the account has no LINE', async () => {
    draw({ reminder: { line: false } });
    answer = () =>
      Response.json({ code: 'VALIDATION', message: 'บัญชีนี้ยังไม่ได้เชื่อม LINE' }, { status: 400 });
    fireEvent.click(screen.getByLabelText(t.remind.line));
    expect((await screen.findByRole('alert')).textContent).toBe('บัญชีนี้ยังไม่ได้เชื่อม LINE');
    expect(screen.getByLabelText<HTMLInputElement>(t.remind.line).checked).toBe(false);
  });

  it('its host gets the way to open it in place of a reminder', () => {
    draw({ canOpen: true });
    expect(text()).toContain(t.room.open);
    expect(screen.queryByText(t.remind.ask)).toBeNull();
  });
});

describe('the notice that a room is open', () => {
  afterEach(cleanup);
  it('is there only when there is such a room', () => {
    const { rerender, container } = render(<OpenedForMe rooms={[]} />);
    expect(container.textContent).toBe('');
    rerender(<OpenedForMe rooms={[{ ...room, status: 'LIVE' }]} />);
    expect(links()).toEqual([[`${t.enter} [หัวข้อห้อง]`, '/pativedha/live/r1']]);
  });
});

describe('a room that is over', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });
  const ended: LiveRoomCard = {
    ...room,
    status: 'ENDED',
    openedAt: '2026-12-26T12:35:00.000Z',
    endedAt: '2026-12-26T13:35:00.000Z',
  };
  const names = () => links().map(([name]) => name);

  it('has no sound to play, and goes on as a thread only while ลานสนทนา is open (owner decision 12)', () => {
    const { container } = render(<EndedRoom room={ended} help={null} />);
    expect(container.textContent).toContain(t.ended.body);
    expect(container.textContent).toContain('๑๙:๓๕ น.');
    expect(container.querySelector('audio, video, [download]')).toBeNull();
    expect(names()).toContain(t.ended.others);
    expect(names()).not.toContain(t.ended.continue);
    cleanup();
    vi.stubEnv('BOARD_ENABLED', 'true');
    render(<EndedRoom room={ended} help={null} />);
    const go = links().find(([name]) => name === t.ended.continue)![1]!;
    expect(go).toMatch(/^\/pativedha\/board\/new\?/);
    expect(new URL(go, 'http://x').searchParams.get('ref')).toBe('sutta/s1/s1-1');
  });

  it('says so when it was never opened', () => {
    const { container } = render(<EndedRoom room={{ ...ended, openedAt: null }} help={null} />);
    expect(container.textContent).toContain(t.ended.unopened);
    expect(container.textContent).not.toContain(t.ended.body);
  });
});
