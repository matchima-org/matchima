import { BOARD_POST_STATUSES, type BoardPostStatus } from '@matchima/shared';
import { SYSTEM, type Actor } from './actor';
import {
  boardTransition,
  shownInReader,
  type BoardEvent,
  type BoardSnapshot,
} from './board-state-machine';
import { DomainError } from './errors';

const AUTHOR: Actor = { kind: 'USER', userId: 'author', memberships: [] };
const OTHER: Actor = { kind: 'USER', userId: 'other', memberships: [] };
const MODERATOR: Actor = { kind: 'MODERATOR', userId: 'mod' };
const VERIFIER: Actor = { kind: 'VERIFIER', userId: 'verifier' };

const post = (p: Partial<BoardSnapshot> = {}): BoardSnapshot => ({
  id: 'p1',
  status: 'DRAFT',
  authorId: 'author',
  hasMedia: false,
  reported: false,
  approved: false,
  sentBack: false,
  ...p,
});
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as DomainError).code;
  }
  return 'OK';
};

describe('submitting', () => {
  it('shows text at once and sends anything with media to a moderator first', () => {
    expect(boardTransition(post(), 'SUBMIT', AUTHOR).to).toBe('PUBLISHED');
    expect(boardTransition(post({ hasMedia: true }), 'SUBMIT', AUTHOR).to).toBe('PENDING_REVIEW');
  });
  it('looks again at a post a moderator sent back, even without media', () => {
    const p = post({ status: 'CHANGES_REQUESTED', sentBack: true });
    expect(boardTransition(p, 'SUBMIT', AUTHOR).to).toBe('PENDING_REVIEW');
  });
  it('publishes a waiting post once its author removed all media, unless it was sent back before', () => {
    const p = post({ status: 'PENDING_REVIEW' });
    expect(boardTransition(p, 'CLEAR_MEDIA', AUTHOR).to).toBe('PUBLISHED');
    expect(code(() => boardTransition({ ...p, hasMedia: true }, 'CLEAR_MEDIA', AUTHOR))).toBe(
      'INVALID_TRANSITION',
    );
    expect(code(() => boardTransition({ ...p, sentBack: true }, 'CLEAR_MEDIA', AUTHOR))).toBe(
      'INVALID_TRANSITION',
    );
  });
  it('is for the author only, and only once', () => {
    for (const a of [OTHER, MODERATOR, VERIFIER, SYSTEM])
      expect(code(() => boardTransition(post(), 'SUBMIT', a))).toBe('FORBIDDEN');
    expect(code(() => boardTransition(post({ status: 'PUBLISHED' }), 'SUBMIT', AUTHOR))).toBe(
      'INVALID_TRANSITION',
    );
  });
});

describe('decisions', () => {
  const EVENTS: BoardEvent[] = ['APPROVE', 'REQUEST_CHANGES', 'HIDE'];
  it.each(EVENTS)('%s needs a board moderator: not a member, not a giving Verifier', (event) => {
    const p = post({ status: 'PENDING_REVIEW', hasMedia: true });
    for (const a of [AUTHOR, OTHER, VERIFIER, SYSTEM])
      expect(code(() => boardTransition(p, event, a))).toBe('FORBIDDEN');
    expect(code(() => boardTransition(p, event, MODERATOR))).toBe('OK');
  });
  it.each(EVENTS)('%s is refused on the moderator’s own post', (event) => {
    const own = post({ status: 'PENDING_REVIEW', authorId: 'mod' });
    expect(code(() => boardTransition(own, event, MODERATOR))).toBe('FORBIDDEN');
  });
  it.each(EVENTS)('%s cannot touch a draft, a post being corrected or a deleted one', (event) => {
    for (const status of ['DRAFT', 'CHANGES_REQUESTED', 'DELETED'] as const)
      expect(code(() => boardTransition(post({ status }), event, MODERATOR))).toBe(
        'INVALID_TRANSITION',
      );
  });
  it('approve publishes, restores and answers the reports; approving twice is refused', () => {
    for (const status of ['PENDING_REVIEW', 'PUBLISHED', 'HIDDEN'] as const)
      expect(boardTransition(post({ status }), 'APPROVE', MODERATOR)).toMatchObject({
        to: 'PUBLISHED',
        closesReports: true,
      });
    const done = post({ status: 'PUBLISHED', approved: true });
    expect(code(() => boardTransition(done, 'APPROVE', MODERATOR))).toBe('INVALID_TRANSITION');
    expect(boardTransition({ ...done, reported: true }, 'APPROVE', MODERATOR).to).toBe('PUBLISHED');
  });
  it('hiding a reported post is temporary: the report stays open until the next decision', () => {
    const p = post({ status: 'PUBLISHED', reported: true });
    expect(boardTransition(p, 'HIDE', MODERATOR)).toMatchObject({
      to: 'HIDDEN',
      closesReports: false,
    });
    const hidden = post({ status: 'HIDDEN', reported: true });
    expect(boardTransition(hidden, 'HIDE', MODERATOR)).toMatchObject({
      to: 'HIDDEN',
      closesReports: true,
    });
    expect(code(() => boardTransition({ ...hidden, reported: false }, 'HIDE', MODERATOR))).toBe(
      'INVALID_TRANSITION',
    );
  });
  it('asking for changes takes the post down and answers the reports', () => {
    const p = post({ status: 'PUBLISHED', reported: true });
    expect(boardTransition(p, 'REQUEST_CHANGES', MODERATOR)).toMatchObject({
      to: 'CHANGES_REQUESTED',
      closesReports: true,
    });
  });
});

describe('deleting', () => {
  it('works for the author in every state, once', () => {
    for (const status of BOARD_POST_STATUSES.filter((s) => s !== 'DELETED'))
      expect(boardTransition(post({ status }), 'DELETE', AUTHOR).to).toBe('DELETED');
    expect(code(() => boardTransition(post({ status: 'DELETED' }), 'DELETE', AUTHOR))).toBe(
      'INVALID_TRANSITION',
    );
  });
  it('is not for other members, moderators or Verifiers; the system may (closed account)', () => {
    for (const a of [OTHER, MODERATOR, VERIFIER])
      expect(code(() => boardTransition(post({ status: 'PUBLISHED' }), 'DELETE', a))).toBe(
        'FORBIDDEN',
      );
    expect(boardTransition(post({ status: 'PUBLISHED' }), 'DELETE', SYSTEM).to).toBe('DELETED');
  });
});

describe('shownInReader (owner decision 10)', () => {
  const now = new Date('2026-12-24T12:00:00Z');
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);
  const c = (p: Partial<Parameters<typeof shownInReader>[0]> = {}) => ({
    status: 'PUBLISHED' as BoardPostStatus,
    publishedAt: hoursAgo(48),
    approvedAt: null,
    reportedAt: null,
    ...p,
  });
  it('needs the whole delay without a report', () => {
    expect(shownInReader(c(), now, 48)).toBe(true);
    expect(shownInReader(c({ publishedAt: hoursAgo(47) }), now, 48)).toBe(false);
    expect(shownInReader(c({ reportedAt: hoursAgo(1) }), now, 48)).toBe(false);
  });
  it('approval is enough, reported or not, whatever the delay', () => {
    const ok = { approvedAt: hoursAgo(1), publishedAt: hoursAgo(1) };
    expect(shownInReader(c(ok), now, 48)).toBe(true);
    expect(shownInReader(c({ ...ok, reportedAt: hoursAgo(2) }), now, null)).toBe(true);
  });
  it('with no delay set, only approved threads show', () => {
    expect(shownInReader(c({ publishedAt: hoursAgo(9999) }), now, null)).toBe(false);
  });
  it('never shows anything that is not public', () => {
    for (const status of BOARD_POST_STATUSES.filter((s) => s !== 'PUBLISHED'))
      expect(shownInReader(c({ status, approvedAt: hoursAgo(1) }), now, 0)).toBe(false);
    expect(shownInReader(c({ publishedAt: null, approvedAt: now }), now, 0)).toBe(false);
  });
});
