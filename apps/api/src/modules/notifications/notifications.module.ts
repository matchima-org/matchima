import { Logger, Module } from '@nestjs/common';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { AdminModule } from '../admin/admin.module';
import { DonationsModule } from '../donations/donations.module';
import { JobsModule } from '../jobs/jobs.module';
import { NeedsModule } from '../needs/needs.module';
import { SanghaModule } from '../sangha/sangha.module';
import { NotificationEvents } from './notification-events';
import { NotificationsController } from './notifications.controller';
import { FakeNotifier, LineNotifier, NOTIFIER } from './notifier';
import { OutboxService } from './outbox.service';

@Module({
  imports: [NeedsModule, DonationsModule, JobsModule, SanghaModule, AdminModule],
  controllers: [NotificationsController],
  providers: [
    {
      provide: NOTIFIER,
      inject: [ENV],
      useFactory: (env: Env) => {
        if (env.NOTIFIER === 'line' && env.LINE_CHANNEL_ACCESS_TOKEN)
          return new LineNotifier(env.LINE_CHANNEL_ACCESS_TOKEN);
        new Logger('Notifier').log('NOTIFIER=fake: LINE messages are kept in memory only');
        return new FakeNotifier();
      },
    },
    OutboxService,
    NotificationEvents,
  ],
  exports: [OutboxService, NOTIFIER],
})
export class NotificationsModule {}
