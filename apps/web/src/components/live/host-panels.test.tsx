import type { LiveHostView, LivePersonView } from '@matchima/shared';
import { LIVE_REPORT_REASON_LABEL } from '@matchima/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { live as t } from '@/i18n/th-live';
import { HostPanels } from './host-panels';
import { HandoverDialog, ReportDialog } from './person-dialogs';

const h = t.hostRoom;
const person = (id: string, seat: LivePersonView['seat'], mic = false): LivePersonView => ({
  id,
  name: `[ชื่อ ${id}]`,
  seat,
  mic,
  hand: false,
});
const view: LiveHostView = {
  graceSeconds: 60,
  hands: [
    { id: 'a', name: '[ชื่อ a]', at: '2026-12-26T12:30:00.000Z', invited: true },
    { id: 'b', name: '[ชื่อ b]', at: '2026-12-26T12:31:00.000Z', invited: false },
  ],
  reports: [
    { id: 'r1', reason: 'ATTAINMENT_CLAIM', name: '[ชื่อ s]', at: '2026-12-26T12:32:00.000Z' },
  ],
  others: [],
};
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const names = (box: string) =>
  within(screen.getByTestId(box))
    .queryAllByRole('button')
    .map((x) => x.textContent);

describe('มุมมองผู้ดูแลห้อง', () => {
  const act = vi.fn(() => Promise.resolve(true));
  const acknowledge = vi.fn(() => Promise.resolve(true));
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  const stage = [person('me', 'HOST', true), person('s', 'SPEAKER', true), person('h2', 'HOST')];
  const panels = (v: LiveHostView = view, on = stage, answer: () => Promise<boolean> = act) => (
    <HostPanels
      view={v}
      stage={on}
      me="me"
      mics={new Map()}
      act={answer}
      acknowledge={acknowledge}
    />
  );

  it('answers a hand, and shows who was invited to speak', () => {
    render(panels());
    expect(screen.getByTestId('hands').textContent).toContain(h.hands('๒'));
    expect(screen.getByTestId('hands').textContent).toContain(`${h.invited} · `);
    fireEvent.click(button(h.of(h.allow, '[ชื่อ a]')));
    expect(act).toHaveBeenLastCalledWith({ action: 'ALLOW', person: 'a' });
    fireEvent.click(button(h.of(h.decline, '[ชื่อ b]')));
    expect(act).toHaveBeenLastCalledWith({ action: 'DECLINE', person: 'b' });
  });

  it('mutes and sends down a speaker at once, and sends out after a question', () => {
    render(panels());
    fireEvent.click(button(h.of(h.mute, '[ชื่อ s]')));
    expect(act).toHaveBeenLastCalledWith({ action: 'MUTE', person: 's' });
    fireEvent.click(button(h.of(h.down, '[ชื่อ s]')));
    expect(act).toHaveBeenLastCalledWith({ action: 'DOWN', person: 's' });
    fireEvent.click(button(h.of(h.remove, '[ชื่อ s]')));
    expect(act).toHaveBeenCalledTimes(2);
    fireEvent.click(button(h.ask.removeYes));
    expect(act).toHaveBeenLastCalledWith({ action: 'REMOVE', person: 's' });
  });

  it('offers nothing against another host but turning a microphone off, and nothing against oneself', () => {
    render(panels());
    // s: ปิดไมค์ · เชิญลง · เชิญออก, then h2: ปิดไมค์ only (off already)
    expect(names('speakers')).toEqual([h.mute, h.down, h.remove, h.mute]);
    expect(button(h.of(h.mute, '[ชื่อ h2]')).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: h.of(h.mute, '[ชื่อ me]') })).toBeNull();
  });

  it('shows what was reported about whom, and nothing about who reported', () => {
    render(panels());
    const box = screen.getByTestId('reports').textContent;
    const about = h.about(LIVE_REPORT_REASON_LABEL.ATTAINMENT_CLAIM, '[ชื่อ s]');
    expect(box).toBe(`${h.reports('๑')}${about}๑๙:๓๒ น.${h.ack}`);
    fireEvent.click(button(h.of(h.ack, about)));
    expect(acknowledge).toHaveBeenCalledExactlyOnceWith('r1');
  });

  it('keeps the focus in the box when the answered row is gone', async () => {
    // as in the room: the new state is set, the press is answered, and only then does React draw
    function Page() {
      const [v, setV] = useState(view);
      return panels(v, stage, async () => {
        await Promise.resolve();
        setV({ ...view, hands: [] });
        return true;
      });
    }
    render(<Page />);
    const allow = button(h.of(h.allow, '[ชื่อ a]'));
    allow.focus();
    fireEvent.click(allow);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('hands')));
    screen.getByText(h.noHands);
  });

  it('gives the focus back to the button that asked when the answer is no', () => {
    render(panels());
    fireEvent.click(button(h.of(h.remove, '[ชื่อ s]')));
    expect(document.activeElement).toBe(button(h.ask.removeYes));
    fireEvent.click(button(h.ask.no));
    expect(document.activeElement).toBe(button(h.of(h.remove, '[ชื่อ s]')));
    expect(act).not.toHaveBeenCalled();
  });

  it('forgets the question about someone who has left the stage', () => {
    const { rerender } = render(panels());
    fireEvent.click(button(h.of(h.remove, '[ชื่อ s]')));
    rerender(panels(view, []));
    rerender(panels());
    expect(screen.queryByRole('button', { name: h.ask.removeYes })).toBeNull();
    button(h.of(h.remove, '[ชื่อ s]'));
  });
});

describe('แจ้งผู้ดูแลห้อง', () => {
  afterEach(cleanup);
  const people = [person('h', 'HOST', true), person('l', 'LISTENER')];
  const send = vi.fn(() => Promise.resolve(true));

  it('takes one person and one reason, and no other words', async () => {
    render(<ReportDialog people={people} error="" onSend={send} />);
    fireEvent.click(button(t.room.tell));
    const submit = () => fireEvent.click(button(t.report.send));
    submit();
    expect(screen.getByRole('alert').textContent).toBe(t.report.pickWho);
    fireEvent.change(screen.getByLabelText(t.report.who), { target: { value: 'l' } });
    submit();
    expect(screen.getByRole('alert').textContent).toBe(t.report.pick);
    expect(document.querySelector('textarea, input[type=text]')).toBeNull();
    fireEvent.click(screen.getByLabelText(LIVE_REPORT_REASON_LABEL.RECORDING));
    submit();
    await waitFor(() =>
      expect(send).toHaveBeenCalledExactlyOnceWith({ person: 'l', reason: 'RECORDING' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('does not send a report about someone who has left meanwhile', () => {
    const { rerender } = render(<ReportDialog people={people} error="" onSend={send} />);
    send.mockClear();
    fireEvent.click(button(t.room.tell));
    fireEvent.change(screen.getByLabelText(t.report.who), { target: { value: 'l' } });
    fireEvent.click(screen.getByLabelText(LIVE_REPORT_REASON_LABEL.ATTAINMENT_CLAIM));
    rerender(<ReportDialog people={[people[0]!]} error="" onSend={send} />);
    fireEvent.click(button(t.report.send));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(t.report.pickWho);
  });
});

describe('ส่งต่อให้ผู้ดูแลอีกคน', () => {
  afterEach(cleanup);
  const send = vi.fn(() => Promise.resolve(true));

  it('names those who may take over, and says so when there is nobody', async () => {
    const { rerender } = render(<HandoverDialog others={[]} error="" onSend={send} />);
    fireEvent.click(button(h.handover));
    screen.getByText(h.handTo.none);
    expect(button(h.handTo.send).disabled).toBe(true);
    rerender(<HandoverDialog others={[{ id: 'h2', name: '[ผู้ดูแล ข]' }]} error="" onSend={send} />);
    fireEvent.click(screen.getByLabelText('[ผู้ดูแล ข]'));
    fireEvent.click(button(h.handTo.send));
    await waitFor(() => expect(send).toHaveBeenCalledExactlyOnceWith('h2'));
  });
});
