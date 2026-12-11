import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AccountUpdateInput, ConsentInput, DataRequestInput } from '@matchima/shared';
import { CurrentActor } from '../../common/request';
import { ApiZodBody, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Authed } from '../auth/guards';
import { AccountService } from './account.service';

@ApiTags('account')
@Controller('me')
@Authed()
export class AccountController {
  constructor(private readonly svc: AccountService) {}

  @Get('account')
  view(@CurrentActor() a: Actor) {
    return this.svc.view(a);
  }

  @Patch('account')
  @ApiZodBody(AccountUpdateInput)
  update(@CurrentActor() a: Actor, @Body(new ZodPipe(AccountUpdateInput)) b: AccountUpdateInput) {
    return this.svc.update(a, b);
  }

  @Post('consents')
  @HttpCode(200)
  @ApiZodBody(ConsentInput)
  consent(@CurrentActor() a: Actor, @Body(new ZodPipe(ConsentInput)) b: ConsentInput) {
    return this.svc.consent(a, b);
  }

  @Post('requests')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiZodBody(DataRequestInput)
  request(@CurrentActor() a: Actor, @Body(new ZodPipe(DataRequestInput)) b: DataRequestInput) {
    return this.svc.request(a, b);
  }
}
