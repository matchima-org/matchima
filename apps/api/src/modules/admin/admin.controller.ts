import { Body, Controller, Get, Header, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  AuditQuery,
  CloseNeedBody,
  DonationAdjustBody,
  FollowUpBody,
  Id,
  NeedDecisionBody,
  PauseNeedBody,
  ReceiverChangeDecisionBody,
  SlipResolveBody,
  SuspendTempleBody,
  TempleDecisionBody,
  ThaiText,
} from '@sahadhammika/shared';
import { z } from 'zod';
import { CurrentActor } from '../../common/request';
import { ApiZodBody, ApiZodQuery, ZodPipe } from '../../common/zod';
import type { Actor } from '../../domain/actor';
import { Admin } from '../auth/guards';
import { DocumentsService } from '../documents/documents.service';
import { DonationsService } from '../donations/donations.service';
import { AdminService } from './admin.service';
import { KpiService } from './kpi.service';

const IdP = new ZodPipe(Id);
const SlipTab = z.enum(['mismatch', 'unreadable', 'auto']).default('mismatch');
const ResolveReportBody = z.object({ dismiss: z.boolean(), note: ThaiText(500) });

@ApiTags('admin')
@Controller('admin')
@Admin()
export class AdminController {
  constructor(
    private readonly svc: AdminService,
    private readonly donations: DonationsService,
    private readonly docs: DocumentsService,
    private readonly kpi: KpiService,
  ) {}

  /** PRD §7 pilot KPIs (aggregates only). */
  @Get('stats')
  stats() {
    return this.kpi.report();
  }

  @Get('queues')
  counts() {
    return this.svc.queueCounts();
  }

  // A1
  @Get('needs')
  needQueue() {
    return this.svc.needQueue();
  }
  @Get('proofs')
  proofQueue() {
    return this.svc.proofQueue();
  }

  @Get('needs/:id')
  need(@Param('id', IdP) id: string) {
    return this.svc.needForReview(id);
  }
  @Post('needs/:id/decision')
  @HttpCode(200)
  @ApiZodBody(NeedDecisionBody)
  decide(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(NeedDecisionBody)) b: NeedDecisionBody,
  ) {
    return this.svc.decideNeed(a, id, b);
  }
  @Post('needs/:id/close')
  @HttpCode(200)
  @ApiZodBody(CloseNeedBody)
  close(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(CloseNeedBody)) b: CloseNeedBody,
  ) {
    return this.svc.closeNeed(a, id, b);
  }
  @Post('needs/:id/pause')
  @HttpCode(200)
  @ApiZodBody(PauseNeedBody)
  pause(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(PauseNeedBody)) b: z.infer<typeof PauseNeedBody>,
  ) {
    return this.svc.pauseNeed(a, id, b.paused, b.note);
  }

  // Temples
  @Get('temples')
  temples() {
    return this.svc.templeQueue();
  }
  @Post('temples/:id/decision')
  @HttpCode(200)
  @ApiZodBody(TempleDecisionBody)
  decideTemple(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(TempleDecisionBody)) b: z.infer<typeof TempleDecisionBody>,
  ) {
    return this.svc.decideTemple(a, id, b);
  }
  @Post('temples/:id/suspension')
  @HttpCode(200)
  @ApiZodBody(SuspendTempleBody)
  suspend(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(SuspendTempleBody)) b: z.infer<typeof SuspendTempleBody>,
  ) {
    return this.svc.suspendTemple(a, id, b.suspended, b.reason);
  }

  // Receiving account changes (2P)
  @Get('receiver-changes')
  receivers() {
    return this.svc.receiverQueue();
  }
  @Post('receiver-changes/:id/decision')
  @HttpCode(200)
  @ApiZodBody(ReceiverChangeDecisionBody)
  receiverDecision(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(ReceiverChangeDecisionBody)) b: z.infer<typeof ReceiverChangeDecisionBody>,
  ) {
    return this.svc.decideReceiverChange(a, id, b.approve, b.note);
  }

  // A2
  @Get('identities')
  identities() {
    return this.svc.identityQueue();
  }

  // A3
  @Get('slips')
  @ApiZodQuery(z.object({ tab: SlipTab }))
  slips(@Query('tab', new ZodPipe(SlipTab)) tab: z.infer<typeof SlipTab>) {
    return this.donations.reviewQueue(tab);
  }
  @Get('slips/counts')
  slipCounts() {
    return this.donations.reviewCounts();
  }
  @Get('slips/:id/image')
  async slipImage(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.docs.signedUrlForVerifier(a, await this.donations.slipDocumentId(id));
  }
  @Post('slips/:id/resolve')
  @HttpCode(200)
  @ApiZodBody(SlipResolveBody)
  resolve(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(SlipResolveBody)) b: z.infer<typeof SlipResolveBody>,
  ) {
    return this.donations.resolve(a, id, b);
  }
  @Post('donations/adjustments')
  @ApiZodBody(DonationAdjustBody)
  adjust(
    @CurrentActor() a: Actor,
    @Body(new ZodPipe(DonationAdjustBody)) b: z.infer<typeof DonationAdjustBody>,
  ) {
    return this.donations.adjust(a, b);
  }

  // A4
  @Get('overdue')
  async overdue() {
    const [overdue, soon] = await Promise.all([this.svc.overdue(), this.svc.dueSoon()]);
    return { overdue, soon };
  }
  @Post('follow-ups')
  @ApiZodBody(FollowUpBody)
  followUp(
    @CurrentActor() a: Actor,
    @Body(new ZodPipe(FollowUpBody)) b: z.infer<typeof FollowUpBody>,
  ) {
    return this.svc.followUp(a, b);
  }

  // A5 (read-only)
  @Get('audit')
  @ApiZodQuery(AuditQuery)
  audit(@Query(new ZodPipe(AuditQuery)) q: AuditQuery) {
    return this.svc.auditLog(q);
  }
  @Get('audit.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="audit-log.csv"')
  @ApiZodQuery(AuditQuery)
  auditCsv(@CurrentActor() a: Actor, @Query(new ZodPipe(AuditQuery)) q: AuditQuery) {
    return this.svc.auditCsv(a, q);
  }

  // Reports
  @Get('reports')
  reports() {
    return this.svc.reports();
  }
  @Post('reports/:id/resolve')
  @HttpCode(200)
  @ApiZodBody(ResolveReportBody)
  resolveReport(
    @CurrentActor() a: Actor,
    @Param('id', IdP) id: string,
    @Body(new ZodPipe(ResolveReportBody)) b: z.infer<typeof ResolveReportBody>,
  ) {
    return this.svc.resolveReport(a, id, b.dismiss, b.note);
  }

  /** Private documents (identity, medical, passbook, slips): short-lived signed URL; every view is logged (C6). */
  @Get('documents/:id/url')
  document(@CurrentActor() a: Actor, @Param('id', IdP) id: string) {
    return this.docs.signedUrlForVerifier(a, id);
  }
}
