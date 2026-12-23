/** Roles given to a monk or a temple's people. The site's own team (Verifier, board moderator) is not among them. */
const SANGHA = ['MONK', 'STEWARD', 'ABBOT'];
export const isSangha = (roles: readonly string[]) => roles.some((r) => SANGHA.includes(r));
