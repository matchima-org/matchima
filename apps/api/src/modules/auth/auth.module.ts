import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ENV } from '../../config/config.module';
import { ActorService } from './actor.service';
import { AUTH_PROVIDER, authProviderFromEnv } from './auth-provider';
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
      useFactory: authProviderFromEnv,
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
