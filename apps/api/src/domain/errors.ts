/** Domain errors carry a stable code and a Thai message safe to show to users. Mapped to HTTP in common/http-exception.filter.ts. */
export type DomainErrorCode =
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_TRANSITION'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'TEMPLE_BLOCKED'
  | 'DONATIONS_CLOSED'
  | 'OVER_TARGET'
  | 'TWO_PERSON_REQUIRED'
  | 'DUPLICATE_SLIP'
  | 'UNAUTHENTICATED'
  | 'UNAVAILABLE'
  /** ห้องสนทนาสด: every place for a listener is taken. Its own code, so a page can tell it from a room that is over. */
  | 'ROOM_FULL';

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export const forbid = (message = 'ไม่มีสิทธิ์ทำรายการนี้'): never => {
  throw new DomainError('FORBIDDEN', message);
};
