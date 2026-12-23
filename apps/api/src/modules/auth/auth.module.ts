import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { ActorService } from './actor.service';
import {
  AUTH_PROVIDER,
  DisabledAuthProvider,
  FakeAuthProvider,
  LineAuthProvider,
} from './auth-provider';
import { AuthController } from './auth.controller';
import {
  AdminGuard,
  BoardModeratorGuard,
  OptionalUserGuard,
  SanghaGuard,
  StaffGuard,
  UserGuard,
} from './guards';
import { TokenService } from './token.service';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    TokenService,
    ActorService,
    UserGuard,
    OptionalUserGuard,
    AdminGuard,
    BoardModeratorGuard,
    StaffGuard,
    SanghaGuard,
    {
      provide: AUTH_PROVIDER,
      inject: [ENV],
      useFactory: (env: Env) => {
        if (env.AUTH_PROVIDER === 'disabled') return new DisabledAuthProvider();
        if (env.AUTH_PROVIDER === 'line') {
          if (!env.LINE_LOGIN_CHANNEL_ID)
            throw new Error('LINE_LOGIN_CHANNEL_ID is required when AUTH_PROVIDER=line');
          return new LineAuthProvider(env.LINE_LOGIN_CHANNEL_ID);
        }
        return new FakeAuthProvider();
      },
    },
  ],
  exports: [
    TokenService,
    ActorService,
    UserGuard,
    OptionalUserGuard,
    AdminGuard,
    BoardModeratorGuard,
    StaffGuard,
    SanghaGuard,
    AUTH_PROVIDER,
  ],
})
export class AuthModule {}
