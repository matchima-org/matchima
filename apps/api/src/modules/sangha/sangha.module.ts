import { Module } from '@nestjs/common';
import { AdminIdentityController } from './admin-identity.controller';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

@Module({
  controllers: [OnboardingController, AdminIdentityController],
  providers: [OnboardingService],
  exports: [OnboardingService],
})
export class SanghaModule {}
