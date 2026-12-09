import { execSync } from 'node:child_process';

const testDbUrl = process.env.TEST_DATABASE_URL;
if (!testDbUrl) {
  console.error('TEST_DATABASE_URL is not set.');
  process.exit(1);
}
if (testDbUrl.toLowerCase().includes('prod')) {
  console.error('BLOCKED: TEST_DATABASE_URL must never point to prod.');
  process.exit(1);
}

execSync('npx prisma migrate deploy', {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: testDbUrl },
});
