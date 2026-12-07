import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Authed } from '../auth/guards';
import { PrivacyService } from './privacy.service';

/** The person types this phrase to confirm (shown on /privacy). */
export const DELETE_CONFIRM = 'ลบบัญชี';
const DeleteBody = z.object({ confirm: z.literal(DELETE_CONFIRM) });

@ApiTags('privacy')
@Controller('me')
@Authed()
export class PrivacyController {
  constructor(private readonly svc: PrivacyService) {}

  @Get('data-export')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Header('content-disposition', 'attachment; filename="sahadhammika-my-data.json"')
  @Header('cache-control', 'no-store')
  export(@CurrentActor() a: Actor) {
    return this.svc.export(a);
  }

  @Post('delete')
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiZodBody(DeleteBody)
  delete(@CurrentActor() a: Actor, @Body(new ZodPipe(DeleteBody)) _b: z.infer<typeof DeleteBody>) {
    return this.svc.anonymise(a);
  }
}
