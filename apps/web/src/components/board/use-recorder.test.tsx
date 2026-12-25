import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { board as t } from '@/i18n/th-board';
import { useRecorder } from './use-recorder';

/** A microphone: `live` until every track of it was stopped. */
class FakeStream {
  live = true;
  getTracks() {
    return [{ stop: () => void (this.live = false) }];
  }
}

class FakeRecorder {
  static made: FakeRecorder[] = [];
  static isTypeSupported = (type: string) => type.startsWith('audio/webm');
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(readonly stream: FakeStream) {
    FakeRecorder.made.push(this);
  }
  start() {
    this.state = 'recording';
  }
  /** What the browser does when it is asked to, and by itself when the microphone goes away. */
  stop() {
    this.state = 'inactive';
    this.onstop?.();
  }
  hear(bytes = 4) {
    this.ondataavailable?.({ data: new Blob([new Uint8Array(bytes)]) });
  }
}

/** Every time the page asked for the microphone, and the way to answer it. */
const asked: ((stream: FakeStream) => void)[] = [];

function Box() {
  const [got, setGot] = useState<string[]>([]);
  const rec = useRecorder({ maxMinutes: 1, maxMb: 1 }, (file) =>
    setGot((all) => [...all, `${file.name} ${file.size}`]),
  );
  return (
    <>
      <button type="button" onClick={() => void rec.start()}>
        อัด
      </button>
      <button type="button" onClick={() => rec.stop(true)}>
        หยุด
      </button>
      <button type="button" onClick={() => rec.stop(false)}>
        ยกเลิก
      </button>
      <output data-testid="now">{rec.recording ? 'recording' : 'idle'}</output>
      <output data-testid="got">{got.join('|')}</output>
      <output data-testid="error">{rec.error}</output>
    </>
  );
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const text = (id: string) => screen.getByTestId(id).textContent;
/** The member allows the microphone. */
const allow = async (n = 0) => {
  const stream = new FakeStream();
  await act(async () => asked[n]!(stream));
  return stream;
};

describe('useRecorder', () => {
  beforeEach(() => {
    asked.length = 0;
    FakeRecorder.made.length = 0;
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: () => new Promise<FakeStream>((ok) => void asked.push(ok)),
      },
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('a second press while the browser is still asking starts one recording, not two', async () => {
    render(<Box />);
    press('อัด');
    press('อัด');
    expect(asked).toHaveLength(1);
    const mic = await allow();
    expect(FakeRecorder.made).toHaveLength(1);
    expect(text('now')).toBe('recording');
    // and a press while it records changes nothing
    press('อัด');
    expect(asked).toHaveLength(1);

    FakeRecorder.made[0]!.hear();
    act(() => press('หยุด'));
    expect(text('got')).toBe(`${t.form.recordName}.webm 4`);
    expect(mic.live).toBe(false);
    expect(text('now')).toBe('idle');
  });

  it('keeps what was recorded when the machine ends it, and says so when there is nothing', async () => {
    render(<Box />);
    press('อัด');
    const first = await allow();
    FakeRecorder.made[0]!.hear(7);
    // a call comes in, or the microphone is pulled out: nobody pressed anything
    act(() => FakeRecorder.made[0]!.stop());
    expect(text('got')).toBe(`${t.form.recordName}.webm 7`);
    expect(text('error')).toBe('');
    expect(first.live).toBe(false);

    press('อัด');
    await allow(1);
    act(() => FakeRecorder.made[1]!.stop());
    expect(text('got')).toBe(`${t.form.recordName}.webm 7`);
    expect(text('error')).toBe(t.form.errors.recordCut);
    expect(text('now')).toBe('idle');
  });

  it('a recording the member cancels leaves nothing and no message', async () => {
    render(<Box />);
    press('อัด');
    const mic = await allow();
    FakeRecorder.made[0]!.hear();
    act(() => press('ยกเลิก'));
    expect(text('got')).toBe('');
    expect(text('error')).toBe('');
    expect(mic.live).toBe(false);
  });

  it('gives the microphone back when the form was left while the browser was asking', async () => {
    const { unmount } = render(<Box />);
    press('อัด');
    unmount();
    const stream = new FakeStream();
    await act(async () => asked[0]!(stream));
    expect(stream.live).toBe(false);
    expect(FakeRecorder.made).toHaveLength(0);
  });

  it('gives the microphone back when the form is left while it records', async () => {
    const { unmount } = render(<Box />);
    press('อัด');
    const mic = await allow();
    unmount();
    expect(mic.live).toBe(false);
  });
});
