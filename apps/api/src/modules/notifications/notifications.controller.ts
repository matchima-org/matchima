import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Id } from '@sahadhammika/shared';
import { z } from 'zod';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import { CurrentActor } from '../../common/request';
import { ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { Admin } from '../auth/guards';
import { OutboxService } from './outbox.service';

const Status = z.enum(['PENDING', 'SENT', 'FAILED', 'DEAD']).optional();

/** Verifier ops view of the LINE outbox (no message text). */
@ApiTags('admin')
@Controller('admin/notifications')
@Admin()
export class NotificationsController {
  constructor(
    private readonly outbox: OutboxService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list(@Query('status', new ZodPipe(Status)) status?: z.infer<typeof Status>) {
    return this.outbox.list(status);
  }

  @Post(':id/retry')
  @HttpCode(200)
  async retry(@CurrentActor() actor: Actor, @Param('id', new ZodPipe(Id)) id: string) {
    if (!(await this.outbox.retry(id)))
      throw new DomainError('CONFLICT', 'รายการนี้ไม่ได้อยู่ในสถานะส่งไม่สำเร็จ');
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actor,
        action: 'notification.retry',
        entityType: 'NotificationOutbox',
        entityId: id,
      }),
    );
    return { ok: true };
  }
}
