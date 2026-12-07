import { Module } from '@nestjs/common';
import { NeedsModule } from '../needs/needs.module';
import { DonationsController } from './donations.controller';
import { DonationsService } from './donations.service';
import { FakeSlipVerifier, SLIP_VERIFIER } from './slip-verifier';

@Module({
  imports: [NeedsModule],
  controllers: [DonationsController],
  // Only the fake exists until the PO chooses a provider; env SLIP_VERIFIER accepts nothing else.
  providers: [DonationsService, { provide: SLIP_VERIFIER, useValue: new FakeSlipVerifier() }],
  exports: [DonationsService],
})
export class DonationsModule {}
