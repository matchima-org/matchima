import { needStatusBadge, type NeedStatus } from '@matchima/shared';
import { board } from '@/i18n/th-board';

const BOARD: Record<string, string | undefined> = {
  ...board.mine.status,
  PENDING_REVIEW: board.waitingText,
};

/**
 * A status code of an audit row as the Thai label the rest of the site uses. The log holds rows of several kinds (Need,
 * กระทู้, member …), so a code this page does not know stays as written: the read-only log must open for every row.
 */
export function auditStatus(entityType: string, code: string): string {
  if (entityType === 'BoardPost') return BOARD[code] ?? code;
  const badge = needStatusBadge(code as NeedStatus) as { label: string } | undefined;
  return badge?.label ?? code;
}
