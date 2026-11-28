import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CreateNeedBody, EndorseBody, Id, ProofBody, UpdateNeedBody } from '@sahadhammika/shared';
import { CurrentActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Sangha } from '../auth/guards';
import { SanghaNeedsService } from './sangha-needs.service';

const IdP = new ZodPipe(Id);

@ApiTags('sangha')
@Controller('sangha')
export class SanghaNeedsController {
  constructor(private readonly svc: SanghaNeedsService) {}

  @Post('needs')
  @Sangha('MONK', 'NOVICE', 'STEWARD')
  @ApiZodBody(CreateNeedBody)
  create(@CurrentActor() a: Actor, @Body(new ZodPipe(CreateNeedBody)) b: CreateNeedBody) {
    return this.svc.create(a, b);
  }

  @Patch('needs/:id')
  @Sangha('MONK', 'NOVICE', 'STEWARD')
  @ApiZodBody(UpdateNeedBody)
  update(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(UpdateNeedBody)) b: UpdateNeedBody,
  ) {
    return this.svc.update(a, id, b);
  }

  @Post('needs/:id/submit')
  @HttpCode(200)
  @Sangha('MONK', 'NOVICE', 'STEWARD')
  submit(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.submit(a, id);
  }

  @Post('needs/:id/endorsement')
  @HttpCode(200)
  @Sangha('ABBOT')
  @ApiZodBody(EndorseBody)
  endorse(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(EndorseBody)) b: EndorseBody,
  ) {
    return this.svc.endorse(a, id, b);
  }

  @Post('needs/:id/proofs')
  @Sangha('STEWARD')
  @ApiZodBody(ProofBody)
  proof(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(ProofBody)) b: ProofBody,
  ) {
    return this.svc.submitProof(a, id, b);
  }

  @Get('temples/:templeId/needs')
  @Sangha()
  needs(@CurrentActor() a: Actor, @Param('templeId', IdP) templeId: string) {
    return this.svc.templeNeeds(a, templeId);
  }

  @Get('temples/:templeId/endorsements')
  @Sangha('ABBOT')
  queue(@CurrentActor() a: Actor, @Param('templeId', IdP) templeId: string) {
    return this.svc.endorseQueue(a, templeId);
  }

  @Get('temples/:templeId/blocked')
  @Sangha()
  async blocked(@Param('templeId', IdP) templeId: string) {
    return { blocked: await this.svc.templeBlocked(templeId) };
  }
}
