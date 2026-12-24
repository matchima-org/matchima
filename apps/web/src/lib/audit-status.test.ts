import { BOARD_POST_STATUSES, LIVE_ROOM_STATUSES, NEED_STATUSES } from '@matchima/shared';
import { describe, expect, it } from 'vitest';
import { auditStatus } from './audit-status';

describe('status codes in the audit log', () => {
  it('has a Thai label for every Need status and every กระทู้ status', () => {
    for (const s of NEED_STATUSES) expect(auditStatus('Need', s)).not.toBe(s);
    for (const s of BOARD_POST_STATUSES.filter((x) => x !== 'DELETED'))
      expect(auditStatus('BoardPost', s)).not.toBe(s);
  });

  it('has one for every status of a live room', () => {
    for (const s of LIVE_ROOM_STATUSES) expect(auditStatus('LiveRoom', s)).not.toBe(s);
  });

  it('keeps the two meanings of the same code apart', () => {
    expect(auditStatus('BoardPost', 'CHANGES_REQUESTED')).toBe('ขอให้แก้');
    expect(auditStatus('Need', 'CHANGES_REQUESTED')).toBe('ทีมขอข้อมูลเพิ่ม');
  });

  it('shows a code it does not know as written instead of failing the page', () => {
    expect(auditStatus('Need', 'PUBLISHED')).toBe('PUBLISHED');
    expect(auditStatus('Something', 'NEW_CODE')).toBe('NEW_CODE');
    expect(auditStatus('BoardPost', 'NEW_CODE')).toBe('NEW_CODE');
  });
});
