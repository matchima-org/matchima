import { Module } from '@nestjs/common';
import { NeedsModule } from '../needs/needs.module';
import { ProofDeadlineJob } from './proof-deadline.job';

@Module({ imports: [NeedsModule], providers: [ProofDeadlineJob], exports: [ProofDeadlineJob] })
export class JobsModule {}
