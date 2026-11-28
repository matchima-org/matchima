import { execSync } from 'node:child_process';
import path from 'node:path';

/** Applies migrations to the test database (non-destructive). Tests create their own rows with unique ids. */
export default async function globalSetup() {
  try {
    process.loadEnvFile(path.join(__dirname, '..', '.env'));
  } catch {
    /* CI env */
  }
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is required');
  execSync('npx prisma migrate deploy', {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
