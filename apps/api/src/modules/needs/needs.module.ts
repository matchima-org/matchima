import { Module } from '@nestjs/common';
import { NeedLifecycleService } from './need-lifecycle.service';

@Module({ providers: [NeedLifecycleService], exports: [NeedLifecycleService] })
export class NeedsModule {}
