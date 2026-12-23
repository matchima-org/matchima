import { Controller, Post, Req } from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DOCUMENT_PURPOSES, Id } from '@matchima/shared';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AuthedRequest } from '../../common/request';
import { CurrentActor } from '../../common/request';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { Authed } from '../auth/guards';
import { DocumentsService } from './documents.service';
import { isBoardPurpose } from './purposes';

/** Slips are uploaded through POST /needs/:id/slips and board files through POST /board/media, not here. */
const UPLOADABLE = DOCUMENT_PURPOSES.filter((p) => p !== 'SLIP' && !isBoardPurpose(p)) as [
  string,
  ...string[],
];
const Fields = z.object({
  purpose: z.enum(
    UPLOADABLE as [(typeof DOCUMENT_PURPOSES)[number], ...(typeof DOCUMENT_PURPOSES)[number][]],
  ),
  needId: Id.optional(),
});

export async function readMultipart(
  req: FastifyRequest,
): Promise<{ file: Buffer; filename: string; fields: Record<string, string> }> {
  const r = req as FastifyRequest & {
    isMultipart?: () => boolean;
    file: (o?: unknown) => Promise<unknown>;
  };
  if (!r.isMultipart?.()) throw new DomainError('VALIDATION', 'ส่งไฟล์แบบ multipart/form-data');
  const part = (await r.file()) as
    | {
        toBuffer: () => Promise<Buffer>;
        filename: string;
        fields: Record<string, { value?: unknown } | { value?: unknown }[]>;
        file: { truncated: boolean };
      }
    | undefined;
  if (!part) throw new DomainError('VALIDATION', 'ไม่พบไฟล์');
  let file: Buffer;
  try {
    file = await part.toBuffer();
  } catch {
    throw new DomainError('VALIDATION', 'ไฟล์ใหญ่เกิน 10 MB');
  }
  if (part.file.truncated) throw new DomainError('VALIDATION', 'ไฟล์ใหญ่เกิน 10 MB');
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(part.fields)) {
    const one = Array.isArray(v) ? v[0] : v;
    if (one && typeof one.value === 'string') fields[k] = one.value;
  }
  return { file, filename: part.filename ?? '', fields };
}

@ApiTags('documents')
@Controller('documents')
export class DocumentsController {
  constructor(private readonly docs: DocumentsService) {}

  /** Upload one file for a later form (Need evidence, identity, passbook, proof…). The server picks the bucket from `purpose`. */
  @Post()
  @Authed()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        purpose: { type: 'string', enum: UPLOADABLE },
      },
    },
  })
  async upload(@CurrentActor() actor: Actor, @Req() req: AuthedRequest) {
    const { file, fields } = await readMultipart(req);
    const f = Fields.safeParse(fields);
    if (!f.success) throw new DomainError('VALIDATION', 'ระบุประเภทเอกสาร');
    const doc = await this.docs.store((actor as { userId: string }).userId, f.data.purpose, file, {
      needId: f.data.needId,
    });
    return {
      id: doc.id,
      purpose: doc.purpose,
      bucket: doc.bucket,
      mimeType: doc.mimeType,
      url: this.docs.publicUrl(doc),
    };
  }
}
