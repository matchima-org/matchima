/** Integration tests run against TEST_DATABASE_URL, never the dev database. */
try {
  process.loadEnvFile('.env');
} catch {
  /* CI provides env vars */
}
process.env.NODE_ENV = 'test';
if (!process.env.TEST_DATABASE_URL)
  throw new Error('TEST_DATABASE_URL is required for integration tests');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.STORAGE_DRIVER = 'memory';
process.env.AUTH_PROVIDER = 'fake';
process.env.NOTIFIER = 'fake';
process.env.JOBS_ENABLED = 'false';
