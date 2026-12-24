import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './common/audit.service';
import { ClockModule } from './common/clock.module';
import { AppExceptionFilter } from './common/http-exception.filter';
import { PrismaModule } from './common/prisma.service';
import { ConfigModule } from './config/config.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthController } from './modules/health/health.controller';
import { JobsModule } from './modules/jobs/jobs.module';
import { NeedsModule } from './modules/needs/needs.module';
import { SanghaModule } from './modules/sangha/sangha.module';
import { AdminModule } from './modules/admin/admin.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { DonationsModule } from './modules/donations/donations.module';
import { PublicModule } from './modules/public/public.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { AccountModule } from './modules/account/account.module';
import { BoardModule } from './modules/board/board.module';
import { LiveModule } from './modules/live/live.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuditModule,
    ClockModule,
    ScheduleModule.forRoot(),
    // Public and upload endpoints are rate-limited; stricter limits are set per route with @Throttle.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
      skipIf: () => process.env.RATE_LIMIT_DISABLED === 'true',
    }),
    AuthModule,
    DocumentsModule,
    PublicModule,
    DonationsModule,
    AdminModule,
    NeedsModule,
    JobsModule,
    SanghaModule,
    NotificationsModule,
    PrivacyModule,
    AccountModule,
    BoardModule,
    LiveModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AppExceptionFilter },
  ],
})
export class AppModule {}
