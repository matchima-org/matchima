import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CreateInviteBody,
  Id,
  IdentitySubmitBody,
  JoinTempleBody,
  MemberDecisionBody,
  RegisterTempleBody,
} from '@sahadhammika/shared';
import { z } from 'zod';
import { CurrentActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Authed, Sangha } from '../auth/guards';
import { OnboardingService } from './onboarding.service';

const JoinRequestBody = z.object({ templeId: Id, position: z.enum(['MONK', 'NOVICE', 'STEWARD']) });
const IdParam = new ZodPipe(Id);

@ApiTags('onboarding')
@Controller()
export class OnboardingController {
  constructor(private readonly svc: OnboardingService) {}

  @Get('onboarding/temples')
  @Authed()
  search(@Query('q', new ZodPipe(z.string().trim().max(80).optional())) q?: string) {
    return this.svc.searchTemples(q);
  }

  @Post('onboarding/join')
  @Authed()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiZodBody(JoinTempleBody)
  join(@CurrentActor() a: Actor, @Body(new ZodPipe(JoinTempleBody)) b: JoinTempleBody) {
    return this.svc.joinWithCode(a, b);
  }

  @Post('onboarding/join-request')
  @Authed()
  @ApiZodBody(JoinRequestBody)
  joinRequest(
    @CurrentActor() a: Actor,
    @Body(new ZodPipe(JoinRequestBody)) b: z.infer<typeof JoinRequestBody>,
  ) {
    return this.svc.requestToJoin(a, b.templeId, b.position);
  }

  @Post('onboarding/identity')
  @Authed()
  @ApiZodBody(IdentitySubmitBody)
  identity(@CurrentActor() a: Actor, @Body(new ZodPipe(IdentitySubmitBody)) b: IdentitySubmitBody) {
    return this.svc.submitIdentity(a, b);
  }

  @Post('onboarding/temples')
  @Authed()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiZodBody(RegisterTempleBody)
  register(@CurrentActor() a: Actor, @Body(new ZodPipe(RegisterTempleBody)) b: RegisterTempleBody) {
    return this.svc.registerTemple(a, b);
  }

  @Get('temples/:templeId/profile')
  @Sangha()
  profile(@CurrentActor() a: Actor, @Param('templeId', IdParam) templeId: string) {
    return this.svc.templeProfile(a, templeId);
  }

  @Get('temples/:templeId/members')
  @Sangha('ABBOT', 'STEWARD')
  members(@CurrentActor() a: Actor, @Param('templeId', IdParam) templeId: string) {
    return this.svc.templeMembers(a, templeId);
  }

  @Post('temples/:templeId/members/:memberId/decision')
  @HttpCode(200)
  @Sangha('ABBOT')
  @ApiZodBody(MemberDecisionBody)
  decide(
    @CurrentActor() a: Actor,
    @Param('templeId', IdParam) templeId: string,
    @Param('memberId', IdParam) memberId: string,
    @Body(new ZodPipe(MemberDecisionBody)) b: z.infer<typeof MemberDecisionBody>,
  ) {
    return this.svc.decideMember(a, templeId, memberId, b.approve, b.note);
  }

  @Post('temples/:templeId/invites')
  @Sangha('ABBOT')
  @ApiZodBody(CreateInviteBody)
  invite(
    @CurrentActor() a: Actor,
    @Param('templeId', IdParam) templeId: string,
    @Body(new ZodPipe(CreateInviteBody)) b: z.infer<typeof CreateInviteBody>,
  ) {
    return this.svc.createInvite(a, templeId, b.position);
  }
}
