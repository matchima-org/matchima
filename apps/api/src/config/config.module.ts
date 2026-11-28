import { Global, Module } from '@nestjs/common';
import type { PolicyConfig } from '@sahadhammika/shared';
import { loadEnv, policyFromEnv, type Env } from './env';

export const ENV = Symbol('ENV');
export const POLICY = Symbol('POLICY');

@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: (): Env => loadEnv() },
    { provide: POLICY, inject: [ENV], useFactory: (env: Env): PolicyConfig => policyFromEnv(env) },
  ],
  exports: [ENV, POLICY],
})
export class ConfigModule {}
