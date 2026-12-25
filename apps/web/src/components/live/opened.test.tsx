import type { LiveCancelledNotice, LiveRoomCard } from '@matchima/shared';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { live as t } from '@/i18n/th-live';
import { CancelledForMe, OpenedForMe } from './opened';

afterEach(cleanup);

const cancelled = (id: string, title: string): LiveCancelledNotice => ({
  id,
  title,
  startsAt: '2026-12-26T12:30:00.000Z',
});

/** What the member who asked เตือนฉันเมื่อเปิดห้อง reads at the top of /pativedha and /pativedha/live. */
describe('notices of the live rooms on the web', () => {
  // PO 2026-12-25 (DECISIONS MO-13-7): the sentence is theirs
  it('a cancelled room is told in the PO’s sentence, one line per room, with nothing to press', () => {
    render(
      <CancelledForMe rooms={[cancelled('r1', '[หัวข้อห้อง] ก'), cancelled('r2', '[หัวข้อห้อง] ข')]} />,
    );
    const lines = within(screen.getByTestId('cancelled')).getAllByRole('listitem');
    expect(lines.map((l) => l.textContent)).toEqual([
      'ห้อง [หัวข้อห้อง] ก ที่กำหนดไว้ ๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น. ถูกยกเลิก',
      'ห้อง [หัวข้อห้อง] ข ที่กำหนดไว้ ๒๖ ธ.ค. ๒๕๖๙ ๑๙:๓๐ น. ถูกยกเลิก',
    ]);
    // the room has left the web: no link leads to it
    expect(screen.queryAllByRole('link')).toEqual([]);
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('nothing is drawn when there is nothing to tell', () => {
    const { container } = render(
      <>
        <CancelledForMe rooms={[]} />
        <OpenedForMe rooms={[]} />
      </>,
    );
    expect(container.innerHTML).toBe('');
  });

  it('an open room still leads into it', () => {
    const room = { id: 'r3', title: '[หัวข้อห้อง] ค' } as LiveRoomCard;
    render(<OpenedForMe rooms={[room]} />);
    const box = screen.getByTestId('opened');
    expect(box.textContent).toContain(t.remind.opened);
    expect(within(box).getByRole('link').getAttribute('href')).toBe('/pativedha/live/r3');
  });
});
