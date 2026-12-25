import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { DEFAULT_POLICY } from '@matchima/shared';
import { authenticator } from 'otplib';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/common/prisma.service';
import { POLICY } from '../src/config/config.module';
import { loadEnv } from '../src/config/env';
import { CLOCK, FakeClock } from '../src/domain/clock';
import { fastifyOptions } from '../src/main';

export const TEST_TOTP_SECRET = 'KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD';
export const TEST_PASSWORD = 'test-password-123';

/** Full HTTP stack (same bootstrap as production) with a fake clock and in-memory storage. */
export async function createTestApp(
  opts: { clock?: FakeClock; policy?: Partial<typeof DEFAULT_POLICY> } = {},
) {
  process.env.RATE_LIMIT_DISABLED = 'true';
  const clock = opts.clock ?? new FakeClock(new Date());
  const builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CLOCK)
    .useValue(clock)
    .overrideProvider(POLICY)
    .useValue({ ...DEFAULT_POLICY, ...opts.policy });
  const mod = await builder.compile();
  const app = mod.createNestApplication<NestFastifyApplication>(
    new FastifyAdapter(fastifyOptions()),
  );
  await configureApp(app, loadEnv());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  const prisma = app.get(PrismaService);
  const http = () => request(app.getHttpServer());

  const login = async (userId: string) => {
    const r = await http().post('/v1/auth/dev-login').send({ userId }).expect(200);
    return r.body.accessToken as string;
  };
  const adminLogin = async (userId: string) => {
    const email = `${userId}@example.test`;
    await prisma.user.update({
      where: { id: userId },
      data: {
        email,
        passwordHash: await bcrypt.hash(TEST_PASSWORD, 4),
        totpSecret: TEST_TOTP_SECRET,
      },
    });
    // A code is good for its own half minute only: one made at the very end of it would come too late on a busy machine.
    if (authenticator.timeRemaining() <= 2) await new Promise((r) => setTimeout(r, 2_100));
    const r = await http()
      .post('/v1/admin/auth/login')
      .send({ email, password: TEST_PASSWORD, totp: authenticator.generate(TEST_TOTP_SECRET) })
      .expect(200);
    return r.body.accessToken as string;
  };
  return { app, prisma, http, clock, login, adminLogin };
}
export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
