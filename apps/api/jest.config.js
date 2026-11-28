/** Two projects: pure unit tests (no DB) and integration/e2e tests against Postgres (TEST_DATABASE_URL). */
const base = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json', isolatedModules: true }] },
  moduleFileExtensions: ['ts', 'js', 'json'],
};
module.exports = {
  projects: [
    { ...base, displayName: 'unit', testMatch: ['<rootDir>/src/**/*.spec.ts'] },
    {
      ...base,
      displayName: 'integration',
      testMatch: ['<rootDir>/test/**/*.e2e-spec.ts', '<rootDir>/test/**/*.int-spec.ts'],
      globalSetup: '<rootDir>/test/global-setup.ts',
      setupFiles: ['<rootDir>/test/env.ts'],
    },
  ],
  collectCoverageFrom: ['src/domain/**/*.ts', '!src/**/*.spec.ts', '!src/**/*.module.ts'],
  coverageThreshold: { 'src/domain/': { lines: 90, branches: 85, functions: 90, statements: 90 } },
};
