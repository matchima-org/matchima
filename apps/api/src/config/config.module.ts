import { Global, Module } from '@nestjs/common';
import type { PolicyConfig } from '@matchima/shared';
import { BOARD, boardConfigFromEnv, type BoardConfig } from './board';
import { loadEnv, policyFromEnv, type Env } from './env';
import { LIVE, liveConfigFromEnv, type LiveConfig } from './live';

export const ENV = Symbol('ENV');
export const POLICY = Symbol('POLICY');

@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: (): Env => loadEnv() },
    { provide: POLICY, inject: [ENV], useFactory: (env: Env): PolicyConfig => policyFromEnv(env) },
    {
      provide: BOARD,
      inject: [ENV],
      useFactory: (env: Env): BoardConfig => boardConfigFromEnv(env),
    },
    {
      provide: LIVE,
      inject: [ENV],
      useFactory: (env: Env): LiveConfig => liveConfigFromEnv(env),
    },
  ],
  exports: [ENV, POLICY, BOARD, LIVE],
})
export class ConfigModule {}
