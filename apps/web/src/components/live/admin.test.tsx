import type { LiveAdminRoom, LiveHostRow } from '@matchima/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live } from '@/i18n/th-live';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

import { AckReport, AppointHost, CancelRoom, RevokeHost } from './admin-controls';
import { RoomForm } from './admin-form';

const t = live.admin;
const f = t.form;
const since = '2026-01-02T03:00:00.000Z';
const row = (id: string, name: string): LiveHostRow => ({
  id,
  name,
  since,
  grantedAt: since,
  grantedBy: null,
});
const hosts = [row('h1', '[ผู้ดูแล ก]'), row('h2', '[ผู้ดูแล ข]')];
const sutta = {
  label: '[ชื่อพระสูตร] ๙/๓',
  path: 'sutta/s1/s1-1',
  edition: 'main',
  n: 3,
  title: '[ชื่อพระสูตร]',
  ref: '๙/๓',
  pitaka: 'พระสุตตันตปิฎก',
  editionName: '[ฉบับหลัก]',
};

/** The two services behind the form, by address. */
let asked: { method: string; path: string; body?: unknown }[];
let refuse: Record<string, Response | undefined>;
beforeEach(() => {
  asked = [];
  refuse = {};
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const path = decodeURIComponent(url);
      const method = init.method ?? 'GET';
      asked.push({ method, path, ...(init.body ? { body: JSON.parse(String(init.body)) } : {}) });
      const no = refuse[path];
      if (no) return Promise.resolve(no);
      if (path.startsWith('/bff-admin/admin/live/members'))
        return Promise.resolve(Response.json([{ id: 'm1', name: '[ชื่อที่แสดง]', since }]));
      if (path.startsWith('/bff/board/suttas'))
        return Promise.resolve(Response.json({ items: [sutta] }));
      return Promise.resolve(Response.json({ ok: true }));
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const field = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
const type = (name: string | RegExp, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const saved = () => asked.filter((x) => x.method !== 'GET');
const pick = async (popup: string, name: string) => {
  const list = await screen.findByTestId(popup);
  fireEvent.mouseDown(await within(list).findByText(name));
  fireEvent.click(within(list).queryByText(name) ?? list);
};

describe('กำหนดห้องใหม่', () => {
  it('sends what the board asks for, at Bangkok time, with ids and not names', async () => {
    render(<RoomForm hosts={hosts} room={null} limit={100} />);
    type(f.title, '[หัวข้อห้อง]');
    fireEvent.change(field(f.room), { target: { value: 'TEXT' } });
    type(/^วันและเวลา/, '2026-12-26T19:30');
    fireEvent.change(field(f.hosts), { target: { value: 'h1' } });
    type(f.speakers, 'ชื่อ');
    await pick('member-popup', '[ชื่อที่แสดง]');
    type(f.tags, '@ชื่อ');
    await pick('sutta-popup', '[ชื่อพระสูตร]');
    await waitFor(() => button(f.remove(`@${sutta.label}`)));
    fireEvent.click(button(f.save));
    await screen.findByText(f.saved);
    expect(saved()).toEqual([
      {
        method: 'POST',
        path: '/bff-admin/admin/live/rooms',
        body: {
          title: '[หัวข้อห้อง]',
          room: 'TEXT',
          startsAt: '2026-12-26T19:30:00+07:00',
          hostIds: ['h1'],
          speakerIds: ['m1'],
          tags: [sutta],
          maxListeners: 100,
        },
      },
    ]);
    expect(refresh).toHaveBeenCalledTimes(1);
    // ready for the next one
    expect(field(f.title).value).toBe('');
    expect(screen.queryByRole('button', { name: f.remove('[ผู้ดูแล ก]') })).toBeNull();
  });

  it('asks for the first thing that is missing and puts the cursor there', () => {
    render(<RoomForm hosts={hosts} room={null} limit={100} />);
    const missing = () => [screen.getByRole('alert').textContent, document.activeElement?.id];
    const next = (name: string | RegExp) => {
      fireEvent.click(button(f.save));
      const [words, id] = missing();
      expect(id).toBe(field(name).id);
      expect(field(name).getAttribute('aria-invalid')).toBe('true');
      return words;
    };
    expect(next(f.title)).toBe('ใส่หัวข้อห้อง');
    type(f.title, '[หัวข้อห้อง]');
    expect(next(f.room)).toBe('เลือกหมวด');
    fireEvent.change(field(f.room), { target: { value: 'TEXT' } });
    expect(next(/^วันและเวลา/)).toBe('เลือกวันและเวลา');
    type(/^วันและเวลา/, '2026-12-26T19:30');
    expect(next(f.hosts)).toBe('เลือกผู้ดูแลห้องอย่างน้อย 1 คน');
    expect(saved()).toEqual([]);
  });

  it('จำนวนผู้เข้าห้องสูงสุด: starts with the number from the api, and never goes above it', async () => {
    render(<RoomForm hosts={hosts} room={null} limit={100} />);
    const most = 'จำนวนผู้เข้าห้องสูงสุด';
    expect(field(most).value).toBe('100');
    type(f.title, '[หัวข้อห้อง]');
    fireEvent.change(field(f.room), { target: { value: 'TEXT' } });
    type(/^วันและเวลา/, '2026-12-26T19:30');
    fireEvent.change(field(f.hosts), { target: { value: 'h1' } });
    for (const [value, words] of [
      ['', 'ใส่จำนวนผู้เข้าห้องสูงสุดเป็นตัวเลข'],
      ['0', 'จำนวนผู้เข้าห้องสูงสุดต้องมีอย่างน้อย 1 คน'],
      ['2.5', 'ใส่จำนวนผู้เข้าห้องสูงสุดเป็นจำนวนเต็ม'],
      ['101', f.mostOver(100)],
    ] as const) {
      type(most, value);
      fireEvent.click(button(f.save));
      expect(screen.getByRole('alert').textContent).toBe(words);
      expect(document.activeElement).toBe(field(most));
    }
    expect(saved()).toEqual([]);
    type(most, '25');
    fireEvent.click(button(f.save));
    await screen.findByText(f.saved);
    expect(saved()[0]?.body).toMatchObject({ maxListeners: 25 });
    expect(field(most).value).toBe('100');
  });

  it('does not send the form on Enter in a search field, with or without a result', async () => {
    render(<RoomForm hosts={hosts} room={null} limit={100} />);
    for (const [name, popup] of [
      [f.speakers, 'member-popup'],
      [f.tags, 'sutta-popup'],
    ] as const) {
      type(name, '@ชื่อ');
      // false = the browser is kept from doing what Enter does in a form
      expect(fireEvent.keyDown(field(name), { key: 'Enter' })).toBe(false);
      await within(await screen.findByTestId(popup)).findByRole('option');
      expect(fireEvent.keyDown(field(name), { key: 'Enter' })).toBe(false);
      await waitFor(() => expect(screen.queryByTestId(popup)).toBeNull());
    }
    expect(screen.getAllByRole('button', { name: /^นำ / })).toHaveLength(2);
    expect(saved()).toEqual([]);
  });

  it('leads to appointing someone first when there is no host yet', () => {
    render(<RoomForm hosts={[]} room={null} limit={100} />);
    const box = field(f.hosts) as unknown as HTMLSelectElement;
    expect([box.disabled, box.options[0]?.text]).toEqual([true, f.hostNone]);
  });

  it('changes a planned room, and marks a host who lost the role', async () => {
    const room: LiveAdminRoom = {
      id: 'r1',
      title: '[หัวข้อห้อง]',
      room: 'PRACTICE',
      startsAt: '2026-12-26T12:30:00.000Z',
      hosts: [],
      listeners: 0,
      status: 'BLOCKED',
      openedAt: null,
      endedAt: null,
      endReason: null,
      hostRefs: [{ id: 'h9', name: '[ผู้ดูแล ค]', since, active: false }],
      speakerRefs: [],
      tags: [sutta],
      maxListeners: 40,
    };
    render(<RoomForm hosts={hosts} room={room} limit={100} />);
    expect(field(/^วันและเวลา/).value).toBe('2026-12-26T19:30');
    screen.getByText(/ถูกถอนแล้ว/);
    fireEvent.click(button(f.remove('[ผู้ดูแล ค]')));
    fireEvent.change(field(f.hosts), { target: { value: 'h2' } });
    refuse['/bff-admin/admin/live/rooms/r1'] = Response.json(
      { code: 'INVALID_TRANSITION', message: 'ห้องนี้เปิดแล้ว' },
      { status: 409 },
    );
    fireEvent.click(button(f.save));
    expect((await screen.findByRole('alert')).textContent).toBe('ห้องนี้เปิดแล้ว');
    // someone opened it meanwhile: the page shows what stands there now
    expect(refresh).toHaveBeenCalledTimes(1);
    refuse = {};
    fireEvent.click(button(f.save));
    await screen.findByText(f.saved);
    expect(saved()).toHaveLength(2);
    expect(saved()[1]).toMatchObject({
      method: 'PATCH',
      path: '/bff-admin/admin/live/rooms/r1',
      body: { hostIds: ['h2'], tags: [sutta], maxListeners: 40 },
    });
    expect(field(f.title).value).toBe('[หัวข้อห้อง]');
  });
});

describe('ผู้ดูแลห้องที่แต่งตั้ง', () => {
  it('appoints the member who was found, not what was typed', async () => {
    render(<AppointHost />);
    expect(button(t.hosts.appoint).disabled).toBe(true);
    type(t.hosts.who, 'ชื่อ');
    await pick('member-popup', '[ชื่อที่แสดง]');
    await waitFor(() => expect(button(t.hosts.appoint).disabled).toBe(false));
    fireEvent.click(button(t.hosts.appoint));
    await screen.findByText(t.hosts.appointed('[ชื่อที่แสดง]'));
    expect(saved()).toEqual([
      { method: 'POST', path: '/bff-admin/admin/live/hosts', body: { userId: 'm1' } },
    ]);
  });

  it('revokes after a question', async () => {
    render(<RevokeHost id="h1" name="[ผู้ดูแล ก]" />);
    fireEvent.click(button(t.hosts.revokeOf('[ผู้ดูแล ก]')));
    screen.getByText(t.hosts.revokeAsk('[ผู้ดูแล ก]'));
    expect(document.activeElement).toBe(button(t.hosts.revoke));
    fireEvent.click(button(t.hosts.revokeNo));
    expect(document.activeElement).toBe(button(t.hosts.revokeOf('[ผู้ดูแล ก]')));
    fireEvent.click(button(t.hosts.revokeOf('[ผู้ดูแล ก]')));
    expect(saved()).toEqual([]);
    fireEvent.click(button(t.hosts.revoke));
    await waitFor(() =>
      expect(saved()).toEqual([{ method: 'DELETE', path: '/bff-admin/admin/live/hosts/h1' }]),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});

// PO 2026-12-25 (DECISIONS MO-13-7)
describe('ยกเลิกห้อง', () => {
  const room = '[หัวข้อห้อง]';
  const to = '/bff-admin/admin/live/rooms/r1/cancel';

  it('asks first, and the answer no leaves the room as it is', () => {
    render(<CancelRoom id="r1" title={room} />);
    fireEvent.click(button(t.cancel.of(room)));
    // the question says what cannot be undone, in the words of the board
    screen.getByText('ยกเลิกห้อง [หัวข้อห้อง]? ยกเลิกแล้วเปิดใหม่ไม่ได้');
    expect(document.activeElement).toBe(button(t.cancel.button));
    fireEvent.click(button(t.cancel.no));
    expect(document.activeElement).toBe(button(t.cancel.of(room)));
    expect(saved()).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('cancels after the answer yes, with nothing in the request but the room', async () => {
    render(<CancelRoom id="r1" title={room} />);
    fireEvent.click(button(t.cancel.of(room)));
    fireEvent.click(button(t.cancel.button));
    await waitFor(() => expect(saved()).toEqual([{ method: 'POST', path: to }]));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('says why when the room opened in the meantime', async () => {
    refuse[to] = Response.json(
      { code: 'INVALID_TRANSITION', message: 'ห้องนี้เปิดอยู่แล้ว' },
      { status: 409 },
    );
    render(<CancelRoom id="r1" title={room} />);
    fireEvent.click(button(t.cancel.of(room)));
    fireEvent.click(button(t.cancel.button));
    expect((await screen.findByRole('alert')).textContent).toBe('ห้องนี้เปิดอยู่แล้ว');
    // the table is read again, so the row shows what the room is now
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});

describe('รายการที่ผู้ฟังแจ้ง', () => {
  it('is acknowledged, or says why not', async () => {
    refuse['/bff-admin/admin/live/reports/x1/ack'] = Response.json(
      { code: 'NOT_FOUND', message: 'ไม่พบรายการ' },
      { status: 404 },
    );
    render(<AckReport id="x1" label="รับทราบ อื่น ๆ" />);
    fireEvent.click(button('รับทราบ อื่น ๆ'));
    expect((await screen.findByRole('alert')).textContent).toBe('ไม่พบรายการ');
    expect(saved()).toEqual([{ method: 'POST', path: '/bff-admin/admin/live/reports/x1/ack' }]);
  });
});
