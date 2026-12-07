import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Id, IdentityDecisionBody } from '@sahadhammika/shared';
import { CurrentActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Admin } from '../auth/guards';
import { OnboardingService } from './onboarding.service';

@ApiTags('admin')
@Controller('admin/identities')
@Admin()
export class AdminIdentityController {
  constructor(private readonly svc: OnboardingService) {}

  @Post(':id/decision')
  @HttpCode(200)
  @ApiZodBody(IdentityDecisionBody)
  decide(
    @CurrentActor() a: Actor,
    @Param('id', new ZodPipe(Id)) id: string,
    @Body(new ZodPipe(IdentityDecisionBody)) b: IdentityDecisionBody,
  ) {
    return this.svc.decideIdentity(a, id, b);
  }
}
