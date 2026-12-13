import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type { DocumentBucket } from '@matchima/shared';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';

/** S3-compatible object storage (Cloudflare R2 in production, SeaweedFS locally, in-memory for tests). */
export interface StorageDriver {
  put(bucket: DocumentBucket, key: string, body: Buffer, contentType: string): Promise<void>;
  /** Public bucket: stable URL. */
  publicUrl(key: string): string;
  /** Private bucket: short-lived signed URL. */
  signedUrl(key: string, ttlSeconds: number): Promise<string>;
  get(bucket: DocumentBucket, key: string): Promise<Buffer | null>;
}

export class MemoryStorageDriver implements StorageDriver {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();
  async put(bucket: DocumentBucket, key: string, body: Buffer, contentType: string) {
    this.objects.set(`${bucket}/${key}`, { body, contentType });
  }
  publicUrl(key: string) {
    return `memory://public/${key}`;
  }
  async signedUrl(key: string, ttl: number) {
    return `memory://private/${key}?expires=${ttl}`;
  }
  async get(bucket: DocumentBucket, key: string) {
    return this.objects.get(`${bucket}/${key}`)?.body ?? null;
  }
}

/**
 * STORAGE_DRIVER=none (SITE_MODE=preview only, env check): no bucket exists yet. Nothing can be stored (preview
 * refuses every write anyway) and nothing can be read: a document link resolves to nothing.
 */
export class NoStorageDriver implements StorageDriver {
  async put(): Promise<void> {
    throw new Error('STORAGE_DRIVER=none: storage is not available in preview mode');
  }
  publicUrl() {
    return '';
  }
  async signedUrl(): Promise<string> {
    throw new Error('STORAGE_DRIVER=none: storage is not available in preview mode');
  }
  async get() {
    return null;
  }
}

export class S3StorageDriver implements StorageDriver {
  private readonly client: S3Client;
  constructor(private readonly env: Env) {
    this.client = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: env.S3_ACCESS_KEY_ID
        ? { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '' }
        : undefined,
    });
  }
  private bucket(b: DocumentBucket) {
    return b === 'PUBLIC' ? this.env.S3_PUBLIC_BUCKET : this.env.S3_PRIVATE_BUCKET;
  }
  async ensureBuckets() {
    for (const b of ['PUBLIC', 'PRIVATE'] as const) {
      try {
        await this.client.send(new HeadBucketCommand({ Bucket: this.bucket(b) }));
      } catch {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket(b) }));
      }
    }
  }
  async put(bucket: DocumentBucket, key: string, body: Buffer, contentType: string) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket(bucket),
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: bucket === 'PUBLIC' ? 'public, max-age=31536000, immutable' : 'no-store',
      }),
    );
  }
  publicUrl(key: string) {
    return `${this.env.S3_PUBLIC_BASE_URL.replace(/\/$/, '')}/${key}`;
  }
  async signedUrl(key: string, ttlSeconds: number) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket('PRIVATE'),
        Key: key,
        ResponseCacheControl: 'no-store',
      }),
      { expiresIn: ttlSeconds },
    );
  }
  async get(bucket: DocumentBucket, key: string) {
    try {
      const r = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket(bucket), Key: key }),
      );
      return Buffer.from(await r.Body!.transformToByteArray());
    } catch {
      return null;
    }
  }
}

export const STORAGE = Symbol('STORAGE');

@Injectable()
export class StorageBootstrap implements OnModuleInit {
  private readonly log = new Logger('storage');
  constructor(
    @Inject(STORAGE) private readonly driver: StorageDriver,
    @Inject(ENV) private readonly env: Env,
  ) {}
  async onModuleInit() {
    // Local convenience only: create buckets on start. In production the buckets are provisioned (docs/DEPLOY.md).
    if (this.driver instanceof S3StorageDriver && this.env.NODE_ENV !== 'production') {
      try {
        await this.driver.ensureBuckets();
      } catch (e) {
        this.log.warn(`could not ensure buckets: ${(e as Error).message}`);
      }
    }
  }
}
