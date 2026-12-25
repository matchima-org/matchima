import { LIVE_SPEAK_CONFIRMATIONS } from '@matchima/shared';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live as t } from '@/i18n/th-live';
import { JoinDialog } from './join-dialog';

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const LINE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari Line/14.2.0';

describe('ก่อนขึ้นพูด', () => {
  const stopped = vi.fn();
  const send = vi.fn(() => Promise.resolve());
  const ask = vi.fn();
  let peak = 128;
  let ear = { fftSize: 0 };

  beforeEach(() => {
    peak = 128;
    ask.mockResolvedValue({
      getTracks: () => [{ stop: stopped }],
      getAudioTracks: () => [{ getSettings: () => ({ deviceId: 'usb' }) }],
    });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Macintosh) Safari/605.1.15',
      mediaDevices: {
        getUserMedia: ask,
        enumerateDevices: () =>
          Promise.resolve([
            { kind: 'audioinput', deviceId: 'own', label: 'ไมค์ในเครื่อง' },
            { kind: 'audioinput', deviceId: 'usb', label: '' },
            { kind: 'videoinput', deviceId: 'cam', label: 'กล้อง' },
          ]),
      },
    });
    vi.stubGlobal(
      'AudioContext',
      class {
        resume = () => Promise.resolve();
        close = () => Promise.resolve();
        createAnalyser = () => {
          const made = {
            fftSize: 0,
            getByteTimeDomainData: (x: Uint8Array) => void x.fill(peak),
          };
          ear = made;
          return made;
        };
        createMediaStreamSource = () => ({ connect: () => undefined });
      },
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  const draw = (over: Partial<Parameters<typeof JoinDialog>[0]> = {}) =>
    render(
      <JoinDialog
        open
        onOpenChange={() => undefined}
        returnTo={{ current: null }}
        host={false}
        error=""
        onSend={send}
        {...over}
      />,
    );
  const tickAll = () => screen.getAllByRole('checkbox').forEach((x) => fireEvent.click(x));
  const test = async () => {
    fireEvent.click(button(t.join.test));
    await screen.findByRole('button', { name: t.join.stop });
  };
  const alert = () => screen.getByRole('alert').textContent;

  it('has the three lines of the board, none ticked beforehand', () => {
    draw();
    const boxes = screen.getAllByRole<HTMLInputElement>('checkbox');
    expect(boxes.map((x) => x.closest('label')?.textContent)).toEqual([
      ...LIVE_SPEAK_CONFIRMATIONS,
    ]);
    expect(boxes.some((x) => x.checked)).toBe(false);
    expect(ask).not.toHaveBeenCalled();
  });

  it('sends the hand after three ticks and a test of the microphone, not before', async () => {
    draw();
    fireEvent.click(button(t.join.send));
    expect(alert()).toBe(t.join.tick);
    tickAll();
    fireEvent.click(button(t.join.send));
    expect(alert()).toBe(t.join.testFirst);
    expect(send).not.toHaveBeenCalled();
    await test();
    fireEvent.click(button(t.join.send));
    await waitFor(() => expect(send).toHaveBeenCalledExactlyOnceWith('usb'));
    // the test is over the moment the hand goes up
    expect(stopped).toHaveBeenCalled();
  });

  it('moves a bar and says when it hears something; names the microphones once it may', async () => {
    draw();
    expect(screen.getByLabelText<HTMLSelectElement>(t.join.mic).options).toHaveLength(1);
    await test();
    await waitFor(() =>
      expect(
        [...screen.getByLabelText<HTMLSelectElement>(t.join.mic).options].map((x) => x.text),
      ).toEqual(['ไมค์ในเครื่อง', t.join.noName('๒')]),
    );
    expect(screen.getByRole('status').textContent).toBe('');
    // it looks ten times a second, and each look sees more than what came since the last one
    expect(ear.fftSize / 48_000).toBeGreaterThan(0.1);
    peak = 200;
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(t.join.heard));
    // choosing another one tests that one
    fireEvent.change(screen.getByLabelText(t.join.mic), { target: { value: 'own' } });
    await waitFor(() =>
      expect(ask).toHaveBeenLastCalledWith({ audio: { deviceId: { exact: 'own' } } }),
    );
  });

  it('lets the microphone go when it cannot be listened to, and does not call that a refusal', async () => {
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('too many');
        }
      },
    );
    draw();
    tickAll();
    fireEvent.click(button(t.join.test));
    // the browser gave the microphone: no bar to watch, and nothing to allow again
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(t.join.noMeter));
    expect(stopped).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByTestId('mic-level')).toBeNull();
    expect(button(t.join.test)).toBeTruthy();
    // so the hand can go up, with the microphone that was given
    fireEvent.click(button(t.join.send));
    await waitFor(() => expect(send).toHaveBeenCalledExactlyOnceWith('usb'));
  });

  it('draws the bar in a Safari that knows the meter under its old name only', async () => {
    const meter = AudioContext;
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', meter);
    draw();
    await test();
    peak = 200;
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(t.join.heard));
    expect(screen.getByTestId('mic-level')).toBeTruthy();
  });

  it('lets the microphone go when the window closes, also while the browser still asks', async () => {
    const { rerender, unmount } = draw();
    await test();
    rerender(
      <JoinDialog
        open={false}
        onOpenChange={() => undefined}
        returnTo={{ current: null }}
        host={false}
        error=""
        onSend={send}
      />,
    );
    expect(stopped).toHaveBeenCalledTimes(1);
    unmount();

    let allow: (x: unknown) => void = () => undefined;
    ask.mockReturnValue(new Promise((r) => (allow = r)));
    const second = draw();
    fireEvent.click(button(t.join.test));
    second.unmount();
    allow({ getTracks: () => [{ stop: stopped }], getAudioTracks: () => [] });
    await waitFor(() => expect(stopped).toHaveBeenCalledTimes(2));
  });

  it('says what to do when the browser gives no microphone', async () => {
    ask.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    draw();
    fireEvent.click(button(t.join.test));
    await waitFor(() => expect(alert()).toBe(t.join.denied));
    ask.mockRejectedValue(new DOMException('no', 'NotFoundError'));
    fireEvent.click(button(t.join.test));
    await waitFor(() => expect(alert()).toBe(t.join.none));
  });

  it('inside LINE: leads to the browser of the machine, by LINE’s own parameter', () => {
    vi.stubGlobal('navigator', { userAgent: LINE });
    draw();
    const out = screen.getByRole('link', { name: t.unsupported.open });
    expect(new URL(out.getAttribute('href')!).searchParams.get('openExternalBrowser')).toBe('1');
    expect(button(t.join.send).disabled).toBe(true);
  });

  it('says to a host what it means for them, and shows what the api refused', () => {
    draw({ host: true, error: 'ห้องนี้ปิดแล้ว' });
    screen.getByText(t.join.leadHost);
    button(t.join.sendHost);
    expect(alert()).toBe('ห้องนี้ปิดแล้ว');
  });
});
