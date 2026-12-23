import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  BoardDecisionInput,
  BoardListQuery,
  BoardMineQuery,
  BoardPageQuery,
  BoardQueueQuery,
  BoardReaderQuery,
  BoardReplyInput,
  BoardReportInput,
  BoardSettingsInput,
  BoardThreadInput,
  Id,
} from '@matchima/shared';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { CurrentActor, OptionalActor, type AuthedRequest } from '../../common/request';
import { ApiZodBody, ApiZodQuery, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { Authed, BoardModeratorGuard, OptionalUserGuard, UserGuard } from '../auth/guards';
import { readMultipart } from '../documents/documents.controller';
import { BoardMediaService } from './board-media.service';
import { BoardMineService } from './board-mine.service';
import { BoardQueueService } from './board-queue.service';
import { BoardService } from './board.service';
import { BoardSwitchGuard } from './board.guard';
import { sendFile } from './send-file';

const IdP = new ZodPipe(Id);
const perMinute = (limit: number) => Throttle({ default: { limit, ttl: 60_000 } });
const UploadFields = z.object({
  kind: z.enum(['IMAGE', 'AUDIO']),
  /** Clock of the recorder in the browser; used only when the file itself does not tell its length. */
  recordedSec: z.coerce.number().positive().max(86_400).optional(),
});

/**
 * ลานสนทนา: reading is open to everyone, everything else needs a signed-in member (owner decision 1).
 * BoardSwitchGuard stands first: with the board off every route here is 404, signed in or not.
 */
@ApiTags('board')
@Controller('board')
@UseGuards(BoardSwitchGuard)
export class BoardController {
  constructor(
    private readonly svc: BoardService,
    private readonly media: BoardMediaService,
  ) {}

  @Get('config')
  config() {
    return this.svc.config();
  }

  @Get('threads')
  @UseGuards(OptionalUserGuard)
  @ApiZodQuery(BoardListQuery)
  list(
    @Query(new ZodPipe(BoardListQuery)) q: BoardListQuery,
    @OptionalActor() viewer: Actor | undefined,
  ) {
    return this.svc.list(q, viewer ?? null);
  }

  @Get('threads/:id')
  @UseGuards(OptionalUserGuard)
  @ApiZodQuery(BoardPageQuery)
  thread(
    @Param('id', IdP) id: string,
    @Query(new ZodPipe(BoardPageQuery)) q: BoardPageQuery,
    @OptionalActor() viewer: Actor | undefined,
  ) {
    return this.svc.thread(id, q.page, viewer ?? null);
  }

  /** Threads that quote a text, for the panel in the reading room (owner decision 10). */
  @Get('reader')
  @ApiZodQuery(BoardReaderQuery)
  reader(@Query(new ZodPipe(BoardReaderQuery)) q: BoardReaderQuery) {
    return this.svc.reader(q.path);
  }

  @Get('media/:id')
  @UseGuards(OptionalUserGuard)
  @perMinute(600)
  async file(
    @Param('id', IdP) id: string,
    @OptionalActor() viewer: Actor | undefined,
    @Headers('range') range: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    return sendFile(reply, await this.media.open(id, viewer ?? null), range);
  }

  @Post('threads')
  @Authed()
  @perMinute(10)
  @ApiZodBody(BoardThreadInput)
  create(@CurrentActor() a: Actor, @Body(new ZodPipe(BoardThreadInput)) b: BoardThreadInput) {
    return this.svc.saveThread(a, b, null);
  }

  @Patch('threads/:id')
  @Authed()
  @perMinute(20)
  @ApiZodBody(BoardThreadInput)
  update(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(BoardThreadInput)) b: BoardThreadInput,
  ) {
    return this.svc.saveThread(a, b, id);
  }

  @Post('threads/:id/replies')
  @Authed()
  @perMinute(20)
  @ApiZodBody(BoardReplyInput)
  reply(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(BoardReplyInput)) b: BoardReplyInput,
  ) {
    return this.svc.reply(a, id, b);
  }

  @Patch('replies/:id')
  @Authed()
  @perMinute(20)
  @ApiZodBody(BoardReplyInput)
  resend(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(BoardReplyInput)) b: BoardReplyInput,
  ) {
    return this.svc.resendReply(a, id, b);
  }

  /** Own draft or own post that was sent back, for the form. */
  @Get('posts/:id/edit')
  @Authed()
  edit(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.edit(a, id);
  }

  @Delete('posts/:id')
  @HttpCode(204)
  @Authed()
  remove(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.remove(a, id);
  }

  @Post('posts/:id/anumodana')
  @HttpCode(200)
  @Authed()
  @perMinute(60)
  anumodana(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.anumodana(a, id, true);
  }

  @Delete('posts/:id/anumodana')
  @Authed()
  @perMinute(60)
  undoAnumodana(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.anumodana(a, id, false);
  }

  @Post('posts/:id/save')
  @HttpCode(200)
  @Authed()
  @perMinute(60)
  save(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.save(a, id, true);
  }

  @Delete('posts/:id/save')
  @Authed()
  @perMinute(60)
  unsave(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.save(a, id, false);
  }

  @Post('posts/:id/report')
  @HttpCode(200)
  @Authed()
  @perMinute(10)
  @ApiZodBody(BoardReportInput)
  report(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(BoardReportInput)) b: BoardReportInput,
  ) {
    return this.svc.report(a, id, b);
  }

  /** One picture or one sound for the form. Shown to nobody until the post it is attached to passes the check. */
  @Post('media')
  @Authed()
  @perMinute(30)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        kind: { type: 'string', enum: ['IMAGE', 'AUDIO'] },
        recordedSec: { type: 'number' },
      },
    },
  })
  async upload(@CurrentActor() a: Actor, @Req() req: AuthedRequest) {
    const { file, filename, fields } = await readMultipart(req);
    const f = UploadFields.safeParse(fields);
    if (!f.success) throw new DomainError('VALIDATION', 'ระบุประเภทสื่อ');
    return this.media.upload((a as { userId: string }).userId, f.data.kind, file, {
      filename,
      recordedSec: f.data.recordedSec,
    });
  }

  @Delete('media/:id')
  @HttpCode(204)
  @Authed()
  removeMedia(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.media.remove(a, id);
  }
}

/** /me/board */
@ApiTags('board')
@Controller('me/board')
@UseGuards(BoardSwitchGuard, UserGuard) // one list: the switch answers before anyone is asked to sign in
@ApiBearerAuth('user')
export class BoardMineController {
  constructor(private readonly svc: BoardMineService) {}

  @Get()
  @ApiZodQuery(BoardMineQuery)
  view(@CurrentActor() a: Actor, @Query(new ZodPipe(BoardMineQuery)) q: BoardMineQuery) {
    return this.svc.view(a, q);
  }

  @Post('notices/read')
  @HttpCode(200)
  read(@CurrentActor() a: Actor) {
    return this.svc.readAll(a);
  }

  @Patch('settings')
  @ApiZodBody(BoardSettingsInput)
  settings(@CurrentActor() a: Actor, @Body(new ZodPipe(BoardSettingsInput)) b: BoardSettingsInput) {
    return this.svc.setLine(a, b.line);
  }
}

/** คิวตรวจลานสนทนา: board moderators only. A giving Verifier has no way in without the role (owner decision 3). */
@ApiTags('board')
@Controller('admin/board')
@UseGuards(BoardSwitchGuard, BoardModeratorGuard)
@ApiBearerAuth('admin')
export class BoardAdminController {
  constructor(
    private readonly svc: BoardQueueService,
    private readonly media: BoardMediaService,
  ) {}

  @Get('queue')
  @ApiZodQuery(BoardQueueQuery)
  queue(@CurrentActor() a: Actor, @Query(new ZodPipe(BoardQueueQuery)) q: BoardQueueQuery) {
    return this.svc.list(a, q);
  }

  @Get('posts/:id')
  detail(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.svc.detail(a, id);
  }

  @Post('posts/:id/decision')
  @HttpCode(200)
  @ApiZodBody(BoardDecisionInput)
  decide(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(BoardDecisionInput)) b: BoardDecisionInput,
  ) {
    return this.svc.decide(a, id, b);
  }

  @Get('media/:id')
  @perMinute(600)
  @Header('cache-control', 'no-store')
  async file(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Headers('range') range: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    return sendFile(reply, await this.media.open(id, a), range);
  }
}
