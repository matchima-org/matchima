import type { MemberPosition, TempleStatus } from '@matchima/shared';
import { activePosition, type Actor } from './actor';
import { DomainError } from './errors';

/** Pure permission rules (CLAUDE.md §5). Choosing a role in L0 grants nothing: only an active membership does. */
const deny = (msg: string): never => {
  throw new DomainError('FORBIDDEN', msg);
};

export const NEED_CREATORS: readonly MemberPosition[] = ['MONK', 'NOVICE', 'STEWARD'];

export function assertCanCreateNeed(
  actor: Actor,
  temple: { id: string; status: TempleStatus },
  blockedByOverdueProof: boolean,
) {
  const pos = activePosition(actor, temple.id);
  if (!pos || !NEED_CREATORS.includes(pos)) deny('เฉพาะพระที่ยืนยันตัวตนแล้วหรือไวยาวัจกรของวัดนี้');
  if (temple.status !== 'VERIFIED')
    deny(temple.status === 'SUSPENDED' ? 'วัดถูกระงับการแจ้งรายการใหม่' : 'วัดยังไม่ผ่านการตรวจสอบ');
  if (blockedByOverdueProof)
    throw new DomainError('TEMPLE_BLOCKED', 'แจ้งรายการใหม่ไม่ได้จนกว่าวัดจะส่งหลักฐานของรายการที่ครบยอดแล้ว');
}

export function assertIsCreator(actor: Actor, need: { createdById: string }) {
  if (actor.kind !== 'USER' || actor.userId !== need.createdById) deny('เฉพาะผู้แจ้งรายการ');
}

export function assertAbbotOf(actor: Actor, templeId: string) {
  if (activePosition(actor, templeId) !== 'ABBOT') deny('เฉพาะเจ้าอาวาสของวัดนี้');
}

export function assertStewardOf(actor: Actor, templeId: string) {
  if (activePosition(actor, templeId) !== 'STEWARD') deny('เฉพาะไวยาวัจกรของวัดนี้');
}

/** Temple profile and receiving-account change requests: steward or abbot. */
export function assertTempleManager(actor: Actor, templeId: string) {
  const pos = activePosition(actor, templeId);
  if (pos !== 'STEWARD' && pos !== 'ABBOT') deny('เฉพาะเจ้าอาวาสหรือไวยาวัจกรของวัดนี้');
}

export function assertVerifier(
  actor: Actor,
): asserts actor is Extract<Actor, { kind: 'VERIFIER' }> {
  if (actor.kind !== 'VERIFIER') deny('เฉพาะทีมตรวจสอบ');
}

/**
 * The abbot approves new monk/novice/steward members and endorses their identity.
 * An abbot's own identity/membership is approved only by two Verifiers (2P).
 */
export function assertCanApproveMember(
  actor: Actor,
  member: { templeId: string; userId: string; position: MemberPosition },
) {
  if (member.position === 'ABBOT') deny('เจ้าอาวาสต้องผ่านผู้ตรวจ 2 คน');
  assertAbbotOf(actor, member.templeId);
  if (actor.kind === 'USER' && actor.userId === member.userId) deny('อนุมัติตนเองไม่ได้');
}

/** Health documents (C6) and identity documents: Verifier only. */
export function canViewPrivateDocuments(actor: Actor): boolean {
  return actor.kind === 'VERIFIER';
}

/** ลานสนทนา: decisions are for board moderators only. A giving Verifier needs the board role as well. */
export function assertBoardModerator(
  actor: Actor,
): asserts actor is Extract<Actor, { kind: 'MODERATOR' }> {
  if (actor.kind !== 'MODERATOR') deny('เฉพาะผู้ตรวจลานสนทนา');
}
