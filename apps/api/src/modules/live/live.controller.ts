import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  Id,
  LiveHandInput,
  LiveHostActionInput,
  LiveHostInput,
  LiveMemberQuery,
  LivePageQuery,
  LiveRemindInput,
  LiveReportInput,
  LiveRoomInput,
} from '@matchima/shared';
import { CurrentActor, OptionalActor } from '../../common/request';
import { ApiZodBody, ApiZodQuery, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Authed, BoardModeratorGuard, OptionalUserGuard } from '../auth/guards';
import { LiveAdminService } from './live-admin.service';
import { LiveHostService } from './live-host.service';
import { LiveRoomsService } from './live-rooms.service';
import { LiveSwitchGuard } from './live.guard';

const IdP = new ZodPipe(Id);
const perMinute = (limit: number) => Throttle({ default: { limit, ttl: 60_000 } });

/**
 * ห้องสนทนาสด: everyone sees which rooms there are, only a signed-in member comes in (owner decision 5).
 * LiveSwitchGuard stands first: with the switch off every route here is 404, signed in or not.
 */
@ApiTags('live')
@Controller('live/rooms')
@UseGuards(LiveSwitchGuard)
export class LiveController {
  constructor(
    private readonly rooms: LiveRoomsService,
    private readonly host: LiveHostService,
  ) {}

  /** Open pages look again twice a minute, and a whole temple may share one address. */
  @Get()
  @UseGuards(OptionalUserGuard)
  @perMinute(600)
  list(@OptionalActor() viewer: Actor | undefined) {
    return this.rooms.list(viewer ?? null);
  }

  @Get(':id')
  @UseGuards(OptionalUserGuard)
  @perMinute(600)
  room(@Param('id', IdP) id: string, @OptionalActor() viewer: Actor | undefined) {
    return this.rooms.room(id, viewer ?? null);
  }

  @Post(':id/remind')
  @HttpCode(200)
  @Authed()
  @perMinute(30)
  @ApiZodBody(LiveRemindInput)
  remind(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(LiveRemindInput)) b: LiveRemindInput,
  ) {
    return this.rooms.remind(a, id, b);
  }

  /** Everyone who asked to be told comes at once when a room opens. */
  @Post(':id/join')
  @HttpCode(200)
  @Authed()
  @perMinute(600)
  join(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.rooms.join(a, id);
  }

  @Post(':id/open')
  @HttpCode(200)
  @Authed()
  @perMinute(30)
  open(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.rooms.open(a, id);
  }

  /** Read every few seconds by everyone in the room; a whole temple may share one address. */
  @Get(':id/state')
  @Authed()
  @perMinute(3000)
  state(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.rooms.state(a, id);
  }

  @Post(':id/hand')
  @HttpCode(200)
  @Authed()
  @ApiZodBody(LiveHandInput)
  hand(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(LiveHandInput)) b: LiveHandInput,
  ) {
    return this.rooms.hand(a, id, b);
  }

  @Post(':id/report')
  @HttpCode(200)
  @Authed()
  @perMinute(20)
  @ApiZodBody(LiveReportInput)
  report(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(LiveReportInput)) b: LiveReportInput,
  ) {
    return this.rooms.report(a, id, b);
  }

  /** Everything a ผู้ดูแลห้อง does in the room. Who may do what is decided in domain/live-state-machine.ts. */
  @Post(':id/host')
  @HttpCode(200)
  @Authed()
  @ApiZodBody(LiveHostActionInput)
  act(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(LiveHostActionInput)) b: LiveHostActionInput,
  ) {
    return this.host.act(a, id, b);
  }

  @Post(':id/reports/:report/ack')
  @HttpCode(200)
  @Authed()
  acknowledge(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Param('report', IdP) report: string,
  ) {
    return this.host.acknowledge(a, id, report);
  }
}

/** /admin/live: the same admin sign-in and role as the queue of ลานสนทนา (owner decision 1, docs MO-13). */
@ApiTags('admin')
@ApiBearerAuth('admin')
@Controller('admin/live')
@UseGuards(LiveSwitchGuard, BoardModeratorGuard)
export class LiveAdminController {
  constructor(private readonly svc: LiveAdminService) {}

  @Get('counts')
  counts(@CurrentActor() a: Actor) {
    return this.svc.counts(a);
  }

  @Get('rooms')
  @ApiZodQuery(LivePageQuery)
  rooms(@CurrentActor() a: Actor, @Query(new ZodPipe(LivePageQuery)) q: LivePageQuery) {
    return this.svc.rooms(a, q.page);
  }

  @Get('rooms/:id')
  room(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.room(a, id);
  }

  @Post('rooms')
  @ApiZodBody(LiveRoomInput)
  schedule(@CurrentActor() a: Actor, @Body(new ZodPipe(LiveRoomInput)) b: LiveRoomInput) {
    return this.svc.schedule(a, b);
  }

  @Patch('rooms/:id')
  @ApiZodBody(LiveRoomInput)
  edit(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(LiveRoomInput)) b: LiveRoomInput,
  ) {
    return this.svc.edit(a, id, b);
  }

  @Post('rooms/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.cancel(a, id);
  }

  @Get('hosts')
  hosts(@CurrentActor() a: Actor) {
    return this.svc.hosts(a);
  }

  @Post('hosts')
  @ApiZodBody(LiveHostInput)
  appoint(@CurrentActor() a: Actor, @Body(new ZodPipe(LiveHostInput)) b: LiveHostInput) {
    return this.svc.appoint(a, b.userId);
  }

  @Delete('hosts/:userId')
  revoke(@CurrentActor() a: Actor, @Param('userId', IdP) userId: string) {
    return this.svc.revoke(a, userId);
  }

  @Get('members')
  @ApiZodQuery(LiveMemberQuery)
  members(@CurrentActor() a: Actor, @Query(new ZodPipe(LiveMemberQuery)) q: LiveMemberQuery) {
    return this.svc.members(a, q.q);
  }

  @Get('reports')
  @ApiZodQuery(LivePageQuery)
  reports(@CurrentActor() a: Actor, @Query(new ZodPipe(LivePageQuery)) q: LivePageQuery) {
    return this.svc.reports(a, q.page);
  }

  @Post('reports/:id/ack')
  @HttpCode(200)
  acknowledge(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.acknowledge(a, id);
  }

  @Get('log')
  @ApiZodQuery(LivePageQuery)
  log(@CurrentActor() a: Actor, @Query(new ZodPipe(LivePageQuery)) q: LivePageQuery) {
    return this.svc.log(a, q.page);
  }
}
