import { Module } from '@nestjs/common';
import { DonationsModule } from '../donations/donations.module';
import { NeedsModule } from '../needs/needs.module';
import { AdminController } from './admin.controller';
import { KpiService } from './kpi.service';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { AdminService } from './admin.service';
import { TempleAccountController } from './temple-account.controller';

@Module({
  imports: [NeedsModule, DonationsModule],
  controllers: [AdminController, TempleAccountController, MembersController],
  providers: [AdminService, KpiService, MembersService],
  exports: [AdminService],
})
export class AdminModule {}
