import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { GiveIntentBody, Id, SlipUploadFields } from '@sahadhammika/shared';
import { type AuthedRequest, CurrentActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { Authed } from '../auth/guards';
import { readMultipart } from '../documents/documents.controller';
import { PrismaService } from '../../common/prisma.service';
import { DonationsService } from './donations.service';

@ApiTags('donations')
@Controller()
export class DonationsController {
  constructor(
    private readonly svc: DonationsService,
    private readonly prisma: PrismaService,
  ) {}

  /** Returns the receiver's QR for the amount. The platform never receives the money (C5). */
  @Post('needs/:id/give')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiZodBody(GiveIntentBody)
  give(
    @Param('id', new ZodPipe(Id)) id: string,
    @Body(new ZodPipe(GiveIntentBody)) b: GiveIntentBody,
  ) {
    return this.svc.giveIntent(id, b.amountSatang);
  }

  @Post('needs/:id/slips')
  @Authed()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        amountSatang: { type: 'integer' },
        anonymous: { type: 'boolean' },
      },
    },
  })
  async slip(
    @CurrentActor() actor: Actor,
    @Param('id', new ZodPipe(Id)) id: string,
    @Req() req: AuthedRequest,
  ) {
    const { file, filename, fields } = await readMultipart(req);
    const f = SlipUploadFields.safeParse(fields);
    if (!f.success) throw new DomainError('VALIDATION', 'ระบุจำนวนเงินที่โอน');
    return this.svc.submitSlip(actor, id, file, filename, f.data.amountSatang, f.data.anonymous);
  }

  @Get('me/giving')
  @Authed()
  mine(@CurrentActor() actor: Actor) {
    return this.svc.myGiving((actor as { userId: string }).userId);
  }

  /** "ติดตามวัด" — donors get LINE updates when this temple publishes proof. */
  @Post('me/follows/:templeId')
  @HttpCode(204)
  @Authed()
  async follow(@CurrentActor() actor: Actor, @Param('templeId', new ZodPipe(Id)) templeId: string) {
    const userId = (actor as { userId: string }).userId;
    const t = await this.prisma.temple.findFirst({
      where: { id: templeId, status: 'VERIFIED' },
      select: { id: true },
    });
    if (!t) throw new DomainError('NOT_FOUND', 'ไม่พบวัด');
    await this.prisma.templeFollow.upsert({
      where: { userId_templeId: { userId, templeId } },
      create: { userId, templeId },
      update: {},
    });
  }

  @Delete('me/follows/:templeId')
  @HttpCode(204)
  @Authed()
  async unfollow(
    @CurrentActor() actor: Actor,
    @Param('templeId', new ZodPipe(Id)) templeId: string,
  ) {
    await this.prisma.templeFollow.deleteMany({
      where: { userId: (actor as { userId: string }).userId, templeId },
    });
  }

  @Get('me/follows')
  @Authed()
  async follows(@CurrentActor() actor: Actor) {
    const rows = await this.prisma.templeFollow.findMany({
      where: { userId: (actor as { userId: string }).userId },
      select: { templeId: true },
    });
    return rows.map((r) => r.templeId);
  }
}
