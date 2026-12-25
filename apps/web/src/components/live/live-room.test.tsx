import type { LiveRoomCard, LiveStateView } from '@matchima/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live as t } from '@/i18n/th-live';
import { SILENCE, type SoundNow } from '@/lib/live/sound';
import type { LiveRoomNow, Visit } from './use-live-room';

/** What the hook gives, set by each test; what the buttons ask of it. */
const now = vi.hoisted(() => ({ value: {} as object, opened: [] as boolean[] }));
vi.mock('./use-live-room', () => ({
  useLiveRoom: (_id: string, opening: boolean) => {
    now.opened.push(opening);
    return now.value;
  },
}));
/** The window before speaking has its own test; here it is one button that sends. */
vi.mock('./join-dialog', () => ({
  JoinDialog: ({ open, onSend }: { open: boolean; onSend: (id: string) => Promise<void> }) =>
    open ? (
      <button type="button" onClick={() => void onSend('usb')}>
        ยืนยันแล้ว
      </button>
    ) : null,
}));

import { LiveRoom } from './live-room';

const room: LiveRoomCard = {
  id: 'r1',
  title: '[หัวข้อห้อง]',
  room: 'TEXT',
  status: 'LIVE',
  startsAt: '2026-12-26T12:30:00.000Z',
  openedAt: '2026-12-26T12:31:00.000Z',
  endedAt: null,
  tags: [],
  hosts: ['[ชื่อผู้ดูแลห้อง]'],
  faces: ['ช'],
  speakers: 1,
  listeners: 2,
  full: null,
  shut: false,
  invited: 0,
  reminder: null,
  canOpen: false,
};
const state = (
  me: Partial<NonNullable<LiveStateView['me']>> = {},
  over: Partial<LiveStateView> = {},
) => ({
  status: 'LIVE' as const,
  openFor: 130,
  people: [
    { id: 'h', name: '[ผู้ดูแล ก]', seat: 'HOST' as const, mic: true, hand: false },
    { id: 'me', name: '[ชื่อที่แสดง]', seat: me.seat ?? 'LISTENER', mic: false, hand: !!me.hand },
    { id: 'l2', name: '[สมาชิก ข]', seat: 'LISTENER' as const, mic: false, hand: false },
  ],
  listeners: 2,
  me: { id: 'me', seat: 'LISTENER' as const, hand: false, confirmed: false, ...me },
  host: null,
  ...over,
});
const host = { graceSeconds: 60, hands: [], reports: [], others: [] };
const yes = () => Promise.resolve(true);
const did = {
  again: vi.fn(),
  play: vi.fn(() => Promise.resolve()),
  raise: vi.fn((_first: boolean) => yes()),
  lower: vi.fn(yes),
  confirmHost: vi.fn(yes),
  mic: vi.fn((_on: boolean, _id?: string) => Promise.resolve()),
  report: vi.fn(yes),
  host: vi.fn((_v: object) => yes()),
  acknowledge: vi.fn(yes),
};
const set = (
  s: LiveStateView | null,
  {
    sound = {},
    visit = { at: 'in' },
    notice = '',
    error = '',
  }: {
    sound?: Partial<SoundNow>;
    visit?: Visit;
    notice?: string;
    error?: string;
  } = {},
) => {
  now.value = {
    visit,
    state: s,
    sound: { ...SILENCE, ...sound },
    notice,
    error,
    waiting: t.status.joining,
    ...did,
  } satisfies LiveRoomNow;
};
const parts = { note: <p>note</p>, rules: <p>rules</p>, help: <p>help</p> };
const draw = (r: Partial<LiveRoomCard> = {}, member = true) =>
  render(<LiveRoom room={{ ...room, ...r }} member={member} parts={parts} />);
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const bar = () => within(screen.getByTestId('room-bar'));
const micButton = () => screen.getByTestId<HTMLButtonElement>('my-mic');
const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

describe('LiveRoom', () => {
  beforeEach(() => {
    now.opened = [];
    Element.prototype.scrollIntoView = () => undefined;
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('a visitor sees the room and signs in to listen; nothing is joined', () => {
    draw({}, false);
    expect(href(t.room.signIn.cta)).toBe('/login?next=%2Fpativedha%2Flive%2Fr1');
    expect(now.opened).toEqual([]);
    expect(screen.queryByTestId('room-bar')).toBeNull();
  });

  it('a member who opens the page of an open room is inside', () => {
    set(state());
    draw();
    expect(now.opened).toContain(false);
    screen.getByText(t.room.openFor('๒ นาที'));
    expect(screen.getAllByTestId('on-stage')).toHaveLength(1);
    expect(screen.getAllByTestId('listener')).toHaveLength(2);
  });

  it('a page that was there before the room opened waits for a press', () => {
    set(state());
    const { rerender } = draw({ status: 'SCHEDULED', openedAt: null });
    screen.getByText(t.room.notYet);
    rerender(<LiveRoom room={room} member parts={parts} />);
    expect(now.opened).toEqual([]);
    fireEvent.click(button(t.enter));
    expect(now.opened).toContain(false);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('a full room is not tried: the page says so, and offers the way in once a place is free', () => {
    set(state());
    const full = { listening: 2, max: 2 };
    const { rerender } = draw({ full, shut: true });
    expect(now.opened).toEqual([]);
    expect(button(t.full).disabled).toBe(true);
    screen.getByText(t.chip.full);
    screen.getByText((_, el) => el?.textContent === `· ${t.listeningOf('๒', '๒')}`);
    rerender(<LiveRoom room={room} member parts={parts} />);
    expect(now.opened).toEqual([]);
    fireEvent.click(button(t.enter));
    expect(now.opened).toContain(false);
  });

  it('a full room lets in whoever the api lets in', () => {
    set(state());
    draw({ full: { listening: 2, max: 2 }, shut: false });
    expect(now.opened).toContain(false);
  });

  it('a host opens the room from its page', () => {
    set(null, { visit: { at: 'joining' } });
    draw({ status: 'SCHEDULED', openedAt: null, canOpen: true });
    expect(screen.queryByText(t.remind.ask)).toBeNull();
    fireEvent.click(button(t.room.open));
    expect(now.opened).toContain(true);
    expect(bar().getByRole('status').textContent).toBe(t.status.joining);
  });

  it('a listener has a locked microphone, and confirms the three lines before the first hand', async () => {
    set(state());
    draw();
    expect([micButton().disabled, micButton().textContent]).toEqual([true, t.room.micLocked]);
    for (const x of [t.hostRoom.muteAll, t.hostRoom.close, t.hostRoom.handover])
      expect(screen.queryByRole('button', { name: x })).toBeNull();
    fireEvent.click(button(t.room.raise));
    expect(did.raise).not.toHaveBeenCalled();
    fireEvent.click(button('ยืนยันแล้ว'));
    await waitFor(() => expect(did.raise).toHaveBeenCalledExactlyOnceWith(true));
    await waitFor(() => expect(screen.queryByText('ยืนยันแล้ว')).toBeNull());
  });

  it('raises again without the window, and takes the hand down', () => {
    set(state({ confirmed: true }));
    const { rerender } = draw();
    fireEvent.click(button(t.room.raise));
    expect(did.raise).toHaveBeenCalledExactlyOnceWith(false);
    set(state({ confirmed: true, hand: true }));
    rerender(<LiveRoom room={room} member parts={parts} />);
    fireEvent.click(button(t.room.lower));
    expect(did.lower).toHaveBeenCalledTimes(1);
  });

  it('someone on the stage turns the microphone on themselves, once the right has arrived', () => {
    set(state({ seat: 'SPEAKER', confirmed: true }));
    const { rerender } = draw();
    expect([micButton().disabled, micButton().textContent]).toEqual([true, t.room.micWait]);
    set(state({ seat: 'SPEAKER', confirmed: true }), { sound: { maySpeak: true } });
    rerender(<LiveRoom room={room} member parts={parts} />);
    expect([micButton().disabled, micButton().textContent]).toEqual([false, t.room.myMicOff]);
    fireEvent.click(micButton());
    expect(did.mic).toHaveBeenCalledExactlyOnceWith(true, undefined);
    expect(screen.queryByRole('button', { name: t.room.raise })).toBeNull();
    // the way out is a link, for everyone but the host
    expect(href(t.room.leave)).toBe('/pativedha/live');
  });

  it('a host confirms the same lines before the first word', async () => {
    set(state({ seat: 'HOST' }, { host }), { sound: { maySpeak: true } });
    draw({ canOpen: true });
    fireEvent.click(micButton());
    expect(did.mic).not.toHaveBeenCalled();
    fireEvent.click(button('ยืนยันแล้ว'));
    await waitFor(() => expect(did.mic).toHaveBeenCalledExactlyOnceWith(true, 'usb'));
    expect(did.confirmHost).toHaveBeenCalledTimes(1);
    expect(did.raise).not.toHaveBeenCalled();
  });

  it('a host mutes everyone at one press and closes the room after a question', () => {
    set(state({ seat: 'HOST', confirmed: true }, { host }), { sound: { maySpeak: true } });
    draw({ canOpen: true });
    screen.getByText(t.hostRoom.grace('๑ นาที'));
    fireEvent.click(button(t.hostRoom.muteAll));
    expect(did.host).toHaveBeenLastCalledWith({ action: 'MUTE_ALL' });
    fireEvent.click(button(t.hostRoom.close));
    expect(did.host).toHaveBeenCalledTimes(1);
    const ask = within(screen.getByRole('group', { name: t.hostRoom.ask.close }));
    fireEvent.click(ask.getByRole('button', { name: t.hostRoom.ask.no }));
    expect(document.activeElement).toBe(button(t.hostRoom.close));
    fireEvent.click(button(t.hostRoom.close));
    fireEvent.click(button(t.hostRoom.ask.closeYes));
    expect(did.host).toHaveBeenLastCalledWith({ action: 'CLOSE' });
  });

  it('keeps the bar, and whatever has the focus in it, when the room changes hands', () => {
    set(state({ seat: 'HOST', confirmed: true }, { host }));
    const { rerender } = draw();
    screen.getByTestId('hands');
    const before = screen.getByTestId('room-bar');
    set(state({ confirmed: true }));
    rerender(<LiveRoom room={{ ...room }} member parts={parts} />);
    expect(screen.queryByTestId('hands')).toBeNull();
    expect(screen.getByTestId('room-bar')).toBe(before);
    button(t.room.raise);
  });

  it('asks for a press when the browser plays nothing by itself, and says when the line is weak', () => {
    set(state(), { sound: { blocked: true, reconnecting: true } });
    draw();
    fireEvent.click(button(t.sound.play));
    expect(did.play).toHaveBeenCalledTimes(1);
    expect(bar().getByRole('status').textContent).toBe(t.status.reconnecting);
  });

  it('shows a refusal where the buttons are', () => {
    set(state(), { error: 'คุณอยู่บนเวทีแล้ว' });
    draw();
    expect(bar().getByRole('alert').textContent).toBe('คุณอยู่บนเวทีแล้ว');
  });

  it.each([
    ['removed', [], [t.out.others]],
    ['elsewhere', [t.out.again], [t.out.others]],
    ['lost', [t.out.again], [t.out.others]],
    ['signedOut', [], [t.out.login, t.out.others]],
  ] as const)('out of the room (%s): why, and where to from here', (why, buttons, links) => {
    set(state(), { visit: { at: 'out', why, message: 'เหตุผล' } });
    draw();
    const out = within(screen.getByTestId('out'));
    expect(out.getByRole('alert').textContent).toBe('เหตุผล');
    expect(out.queryAllByRole('button').map((x) => x.textContent)).toEqual(buttons);
    expect(out.getAllByRole('link').map((x) => x.textContent)).toEqual(links);
    // the people of a room one is not in any more are not shown
    expect(screen.queryAllByTestId('on-stage')).toEqual([]);
    expect(screen.queryByTestId('room-bar')).toBeNull();
  });

  it('a browser that cannot play live sound leads to another one', () => {
    set(null, { visit: { at: 'out', why: 'unsupported', message: t.unsupported.title } });
    draw();
    const box = within(screen.getByTestId('elsewhere'));
    box.getByText(t.unsupported.title);
    box.getByRole('button', { name: t.unsupported.copy });
  });

  it('names nobody twice and marks who is talking in words too', () => {
    set(state(), {
      sound: { talking: new Set(['h']), mics: new Map([['h', false]]) },
    });
    draw();
    const h = screen.getAllByTestId('on-stage')[0]!.textContent;
    expect(h).toContain(t.room.talking);
    // the connection knows the microphone sooner than the api
    expect(h).toContain(t.room.micOff);
    expect(screen.getAllByText(/\[ชื่อที่แสดง\]/)).toHaveLength(1);
  });
});
