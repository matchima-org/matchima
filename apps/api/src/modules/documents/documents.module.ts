import { Global, Module } from '@nestjs/common';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import {
  MemoryStorageDriver,
  NoStorageDriver,
  S3StorageDriver,
  STORAGE,
  StorageBootstrap,
} from './storage.service';

@Global()
@Module({
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    StorageBootstrap,
    {
      provide: STORAGE,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.STORAGE_DRIVER === 'memory'
          ? new MemoryStorageDriver()
          : env.STORAGE_DRIVER === 'none'
            ? new NoStorageDriver()
            : new S3StorageDriver(env),
    },
  ],
  exports: [DocumentsService, STORAGE],
})
export class DocumentsModule {}
