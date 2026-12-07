import { Body, Controller, Post, Param, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Id, ReceiverChangeBody, ReportBody } from '@sahadhammika/shared';
import { CurrentActor, OptionalActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { OptionalUserGuard, Sangha } from '../auth/guards';
import { AdminService } from './admin.service';

@ApiTags('sangha')
@Controller()
export class TempleAccountController {
  constructor(private readonly svc: AdminService) {}

  /** The temple asks to change its receiving account. Effective only after 2 different Verifiers approve (2P). */
  @Post('sangha/temples/:templeId/receiver-change')
  @Sangha('ABBOT', 'STEWARD')
  @ApiZodBody(ReceiverChangeBody)
  request(
    @CurrentActor() a: Actor,
    @Param('templeId', new ZodPipe(Id)) templeId: string,
    @Body(new ZodPipe(ReceiverChangeBody)) b: ReceiverChangeBody,
  ) {
    return this.svc.requestReceiverChange(a, templeId, b);
  }

  /** "รายงานสิ่งผิดปกติ" — anyone, signed in or not. */
  @Post('reports')
  @UseGuards(OptionalUserGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiZodBody(ReportBody)
  report(@OptionalActor() a: Actor | null, @Body(new ZodPipe(ReportBody)) b: ReportBody) {
    return this.svc.report(a, b);
  }
}
