import { Inject, Injectable } from '@nestjs/common';
import type { Document } from '@prisma/client';
import type { DocumentPurpose } from '@matchima/shared';
import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';
import type { Actor } from '../../domain/actor';
import { DomainError } from '../../domain/errors';
import { canViewPrivateDocuments } from '../../domain/permissions';
import { AudioCleanError, cleanAudio } from './audio-clean';
import { EXT, isAudio, isImage, sniff, type SniffedType } from './file-sniff';
import { isBoardPurpose, PURPOSE_RULES, wrongTypeMessage } from './purposes';
import { STORAGE, type StorageDriver } from './storage.service';

export const MAX_IMAGE_PIXELS = 40_000_000;

/** Re-encodes images: strips EXIF/GPS metadata (public images must not leak location), normalises orientation, caps size. */
export async function sanitizeImage(
  buf: Buffer,
  type: SniffedType,
): Promise<{ body: Buffer; type: SniffedType }> {
  const img = sharp(buf, { limitInputPixels: MAX_IMAGE_PIXELS, failOn: 'error' })
    .rotate()
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true });
  if (type === 'image/png') return { body: await img.png().toBuffer(), type };
  if (type === 'image/webp') return { body: await img.webp({ quality: 85 }).toBuffer(), type };
  return { body: await img.jpeg({ quality: 85, mozjpeg: true }).toBuffer(), type: 'image/jpeg' };
}

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE) private readonly storage: StorageDriver,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async store(
    ownerId: string,
    purpose: DocumentPurpose,
    raw: Buffer,
    links: { needId?: string; templeId?: string } = {},
  ): Promise<Document> {
    const rule = PURPOSE_RULES[purpose];
    const detected = sniff(raw);
    if (!detected || !rule.types.includes(detected))
      throw new DomainError('VALIDATION', wrongTypeMessage(purpose));
    let body = raw;
    let type = detected;
    if (isImage(detected)) {
      try {
        ({ body, type } = await sanitizeImage(raw, detected));
      } catch {
        throw new DomainError('VALIDATION', 'ไฟล์รูปเสียหายหรือใหญ่เกินไป');
      }
    } else if (isAudio(detected)) {
      // What a sound file says about itself (title, place, device, day) goes before the file is kept. A file that
      // cannot be read to its end cannot be called clean, and is not kept (DECISIONS MO-11-26).
      try {
        body = cleanAudio(raw, detected);
      } catch (e) {
        if (!(e instanceof AudioCleanError)) throw e;
        throw new DomainError(
          'VALIDATION',
          'รับไฟล์เสียงนี้ไม่ได้ เพราะลบข้อมูลกำกับในไฟล์ (เช่น ชื่อเรื่อง สถานที่ อุปกรณ์) ไม่สำเร็จ กรุณาอัดใหม่หรือใช้ไฟล์อื่น',
        );
      }
    }
    // Hash of the original bytes: used for duplicate-slip detection.
    const sha256 = createHash('sha256').update(raw).digest('hex');
    const key = `${purpose.toLowerCase()}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${EXT[type]}`;
    await this.storage.put(rule.bucket, key, body, type);
    return this.prisma.document.create({
      data: {
        bucket: rule.bucket,
        key,
        purpose,
        sensitivity: rule.sensitivity,
        mimeType: type,
        sizeBytes: body.length,
        sha256,
        ownerId,
        needId: links.needId,
        templeId: links.templeId,
      },
    });
  }

  publicUrl(doc: Pick<Document, 'bucket' | 'key'>): string | null {
    return doc.bucket === 'PUBLIC' ? this.storage.publicUrl(doc.key) : null;
  }

  /** The bytes, for a caller that has already checked who may see them (board media). */
  read(doc: Pick<Document, 'bucket' | 'key'>): Promise<Buffer | null> {
    return this.storage.get(doc.bucket, doc.key);
  }

  /** Private documents are Verifier-only (C6). Every view is written to the AuditLog. */
  async signedUrlForVerifier(actor: Actor, documentId: string) {
    if (!canViewPrivateDocuments(actor))
      throw new DomainError('FORBIDDEN', 'เอกสารนี้เห็นเฉพาะทีมตรวจ');
    const doc = await this.prisma.document.findUnique({ where: { id: documentId } });
    // Board files are the board moderators' work, not the giving Verifiers'.
    if (!doc || isBoardPurpose(doc.purpose)) throw new DomainError('NOT_FOUND', 'ไม่พบเอกสาร');
    const url =
      doc.bucket === 'PUBLIC'
        ? this.storage.publicUrl(doc.key)
        : await this.storage.signedUrl(doc.key, this.env.SIGNED_URL_TTL_SECONDS);
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        actor,
        action: 'document.view',
        entityType: 'Document',
        entityId: doc.id,
        meta: { purpose: doc.purpose, sensitivity: doc.sensitivity, needId: doc.needId },
      }),
    );
    return {
      url,
      expiresIn: doc.bucket === 'PUBLIC' ? null : this.env.SIGNED_URL_TTL_SECONDS,
      mimeType: doc.mimeType,
    };
  }
}
