import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { loadEnv } from './config/env';
import { configureApp } from './bootstrap';

/** Local dev convenience: read apps/api/.env if present. Production config comes from real env vars only. */
export function loadDotEnv() {
  if (process.env.NODE_ENV === 'production') return;
  try {
    process.loadEnvFile('.env');
  } catch {
    /* no .env file — rely on the environment */
  }
}

async function main() {
  loadDotEnv();
  const env = loadEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(fastifyOptions()),
    {
      bufferLogs: true,
    },
  );
  await configureApp(app, env);
  await app.listen(env.PORT, '0.0.0.0');
  console.info(`api listening on :${env.PORT} (docs: /docs)`);
}

/** Request logging redacts everything that may carry documents, slips, tokens or health data (C6). */
export function fastifyOptions() {
  return {
    bodyLimit: 1024 * 1024,
    trustProxy: true,
    logger:
      process.env.NODE_ENV === 'test'
        ? false
        : {
            level: process.env.LOG_LEVEL ?? 'info',
            redact: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.body',
              'res.headers["set-cookie"]',
            ],
            serializers: {
              req: (r: { method: string; url: string; id: string }) => ({
                id: r.id,
                method: r.method,
                url: r.url.split('?')[0],
              }),
            },
          },
  };
}

if (require.main === module) void main();
