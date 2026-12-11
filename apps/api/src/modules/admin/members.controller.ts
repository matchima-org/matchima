import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Id } from '@matchima/shared';
import { CurrentActor } from '../../common/request';
import { ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Admin } from '../auth/guards';
import { MembersService } from './members.service';

@ApiTags('admin')
@Controller('admin/members')
@Admin()
export class MembersController {
  constructor(private readonly svc: MembersService) {}

  @Get('requests')
  requests(@CurrentActor() a: Actor) {
    return this.svc.requests(a);
  }

  @Get(':id')
  member(@CurrentActor() a: Actor, @Param('id', new ZodPipe(Id)) id: string) {
    return this.svc.member(a, id);
  }
}
