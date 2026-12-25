import type { BoardConfigView } from '@matchima/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const uploads = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/board/upload', () => ({
  uploadBoardFile: (kind: string, file: File) => {
    uploads.push(`${kind} ${file.name}`);
    // never done by itself; stopping it fails it, as the real one does
    let stop = () => undefined as void;
    const done = new Promise((_, no) => void (stop = () => no(new Error('stopped'))));
    return { done, cancel: () => stop() };
  },
}));

import { AttachZones } from './attach-files';
import { Consents, NO_CONSENT } from './consents';
import { useAttachments } from './use-attachments';

const ALL: BoardConfigView = {
  image: { maxCount: 2, maxMb: 1 },
  audio: { maxMinutes: 5, maxMb: 1 },
  videoHosts: ['video.example.com'],
  readerDelayHours: null,
} as BoardConfigView;

function Form({ config }: { config: BoardConfigView }) {
  const a = useAttachments(config);
  return (
    <>
      <AttachZones a={a} />
      <Consents value={NO_CONSENT} onChange={() => undefined} media={a.any} rules />
      <output>{a.blocked ?? 'พร้อมส่ง'}</output>
    </>
  );
}
const picture = (name: string, type = 'image/png', size = 10) =>
  new File([new Uint8Array(size)], name, { type });
const pick = (...files: File[]) =>
  fireEvent.change(screen.getByTestId('file-image'), { target: { files } });

describe('แนบสื่อ', () => {
  beforeEach(() => {
    uploads.length = 0;
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => undefined;
  });
  afterEach(cleanup);

  it('shows only the parts this server can take (owner decision 6, BOARD_VIDEO_HOSTS)', () => {
    const { rerender } = render(<Form key="1" config={ALL} />);
    expect(screen.getByTestId('drop-image')).toBeTruthy();
    expect(screen.getByTestId('zone-audio')).toBeTruthy();
    expect(screen.getByText(/ยังไม่เปิดอัปโหลดไฟล์วิดีโอ/)).toBeTruthy();
    // STORAGE_DRIVER=none: no pictures and no sound, links stay
    rerender(<Form key="2" config={{ ...ALL, image: null, audio: null }} />);
    expect(screen.queryByTestId('drop-image')).toBeNull();
    expect(screen.queryByTestId('zone-audio')).toBeNull();
    expect(screen.getByText(/ยังไม่เปิดอัปโหลดไฟล์วิดีโอ/)).toBeTruthy();
    // no video domain either: nothing to attach, so no "แนบสื่อ" at all
    rerender(<Form key="3" config={{ ...ALL, image: null, audio: null, videoHosts: [] }} />);
    expect(screen.queryByText('แนบสื่อ')).toBeNull();
  });

  it('asks the two media boxes and shows the lawyer’s blank only once something is attached', () => {
    render(<Form config={ALL} />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.queryByText(/ถ้อยคำยินยอมฉบับเต็ม/)).toBeNull();
    pick(picture('a.png'));
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.getByText(/ถ้อยคำยินยอมฉบับเต็ม/)).toBeTruthy();
  });

  it('refuses other file types, files over the limit and one picture too many', async () => {
    render(<Form config={ALL} />);
    pick(picture('a.gif', 'image/gif'));
    expect(screen.getByRole('alert').textContent).toContain('JPG');
    pick(picture('big.png', 'image/png', 1024 * 1024 + 1));
    expect(screen.getByRole('alert').textContent).toContain('๑ MB');
    pick(picture('1.png'), picture('2.png'), picture('3.png'));
    expect(screen.getByRole('alert').textContent).toContain('๒ รูป');
    expect(screen.getAllByTestId('attached')).toHaveLength(2);
    // one after another, and the form waits for them
    await vi.waitFor(() => expect(uploads).toEqual(['IMAGE 1.png']));
    expect(screen.getByRole('status').textContent).not.toBe('พร้อมส่ง');
  });

  it('does not send what was still waiting its turn once the form is left', async () => {
    const { unmount } = render(<Form config={ALL} />);
    pick(picture('1.png'), picture('2.png'));
    await vi.waitFor(() => expect(uploads).toEqual(['IMAGE 1.png']));
    unmount();
    // the first one was stopped, and the line moves on
    await new Promise((r) => setTimeout(r, 0));
    expect(uploads).toEqual(['IMAGE 1.png']);
  });
});
