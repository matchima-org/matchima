import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Env } from './config/env';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Shared by main.ts and the e2e tests so both run the same HTTP stack. */
export async function configureApp(app: NestFastifyApplication, env: Env) {
  await app.register(helmet as never, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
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
  app.setGlobalPrefix('v1', { exclude: ['health/(.*)', 'docs', 'docs/(.*)'] });
  app.enableShutdownHooks();
  const docs = env.API_DOCS_ENABLED
    ? env.API_DOCS_ENABLED === 'true' || env.API_DOCS_ENABLED === '1'
    : env.NODE_ENV !== 'production';
  if (!docs) return app;
  const doc = new DocumentBuilder()
    .setTitle('Sahadhammika API')
    .setDescription('Sangha Needs Board. The platform never holds or moves money (C5).')
    .setVersion('0.1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'user')
    .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'admin')
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, doc));
  return app;
}
