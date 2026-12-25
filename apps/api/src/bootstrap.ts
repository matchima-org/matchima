import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Env } from './config/env';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * SITE_MODE=preview (DECISIONS MO-9-2): every request that is not a read is refused before routing, guards or body
 * parsing — sign-in, donations, slips, proofs, admin actions, LINE webhooks, everything. Health checks are GETs.
 */
export function installPreviewReadOnly(app: NestFastifyApplication) {
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onRequest', async (req, reply) => {
      if (READ_METHODS.has(req.method)) return;
      await reply.status(403).send({
        code: 'PREVIEW_READ_ONLY',
        message: 'ฉบับทดลองแสดงผล ยังไม่เปิดให้บันทึกข้อมูล',
      });
    });
}

/** Shared by main.ts and the e2e tests so both run the same HTTP stack. */
export async function configureApp(app: NestFastifyApplication, env: Env) {
  await app.register(helmet as never, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // nothing here needs an inline script: the pages of /docs load theirs from files
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
  await app.register(multipart as never, {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 10, fieldSize: 4096 },
  });
  app.enableCors({ origin: env.WEB_ORIGIN.split(','), credentials: false });
  if (env.SITE_MODE === 'preview') installPreviewReadOnly(app);
  app.setGlobalPrefix('v1', { exclude: ['health', 'health/(.*)', 'docs', 'docs/(.*)'] });
  app.enableShutdownHooks();
  const docs = env.API_DOCS_ENABLED
    ? env.API_DOCS_ENABLED === 'true' || env.API_DOCS_ENABLED === '1'
    : env.NODE_ENV !== 'production';
  if (!docs) return app;
  const doc = new DocumentBuilder()
    .setTitle('Matchima API')
    .setDescription('Sangha Needs Board. The platform never holds or moves money (C5).')
    .setVersion('0.1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'user')
    .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'admin')
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, doc));
  return app;
}
