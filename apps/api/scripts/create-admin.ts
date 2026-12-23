/**
 * Creates (or resets) a team account with password + TOTP. Prints the otpauth:// URI to scan once.
 * Usage: pnpm --filter @matchima/api admin:create -- --email someone@example.org --name "ชื่อผู้ตรวจ"
 *        [--role VERIFIER|BOARD_MODERATOR]   default VERIFIER; run once per role for a person who holds both
 * The password is read from ADMIN_PASSWORD (never pass it as an argument: shell history).
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';

async function main() {
  const args = process.argv.slice(2);
  const get = (k: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const email = get('email')?.toLowerCase();
  const role = get('role') ?? 'VERIFIER';
  const name = get('name') ?? (role === 'VERIFIER' ? 'Verifier' : 'Moderator');
  const password = process.env.ADMIN_PASSWORD;
  if (
    !email ||
    !password ||
    password.length < 12 ||
    (role !== 'VERIFIER' && role !== 'BOARD_MODERATOR')
  ) {
    console.error(
      'usage: ADMIN_PASSWORD=<min 12 chars> admin:create -- --email <email> --name <name> [--role VERIFIER|BOARD_MODERATOR]',
    );
    process.exit(2);
  }
  const prisma = new PrismaClient();
  const secret = authenticator.generateSecret();
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, totpSecret: secret, displayName: name },
    create: { email, passwordHash, totpSecret: secret, displayName: name },
  });
  if (
    !(await prisma.roleAssignment.findFirst({
      where: { userId: user.id, role, revokedAt: null },
    }))
  )
    await prisma.roleAssignment.create({ data: { userId: user.id, role } });
  await prisma.auditLog.create({
    data: {
      actorKind: 'SYSTEM',
      action: 'admin.create',
      entityType: 'User',
      entityId: user.id,
      meta: { via: 'cli', role },
    },
  });
  console.info(`${role} ${email} ready. Scan this in an authenticator app (shown once):`);
  console.info(authenticator.keyuri(email, 'Matchima', secret));
  await prisma.$disconnect();
}
void main();
