import { Module } from '@nestjs/common';
import { NeedLifecycleService } from './need-lifecycle.service';
import { SanghaNeedsController } from './sangha-needs.controller';
import { SanghaNeedsService } from './sangha-needs.service';

@Module({
  controllers: [SanghaNeedsController],
  providers: [NeedLifecycleService, SanghaNeedsService],
  exports: [NeedLifecycleService, SanghaNeedsService],
})
export class NeedsModule {}
