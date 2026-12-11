import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

@Module({
  imports: [NotificationsModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
