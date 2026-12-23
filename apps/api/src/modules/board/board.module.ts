import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { BoardLifecycleService } from './board-lifecycle.service';
import { BoardMediaService } from './board-media.service';
import { BoardMineService } from './board-mine.service';
import { BoardNoticesService } from './board-notices.service';
import { BoardQueueService } from './board-queue.service';
import { BoardAdminController, BoardController, BoardMineController } from './board.controller';
import { BoardSwitchGuard } from './board.guard';
import { BoardService } from './board.service';

/** ลานสนทนา ใต้ปฏิเวธ (docs/PRD.md §15). Loaded always, reachable only while BOARD_ENABLED is on. */
@Module({
  imports: [NotificationsModule],
  controllers: [BoardController, BoardMineController, BoardAdminController],
  providers: [
    BoardSwitchGuard,
    BoardLifecycleService,
    BoardMediaService,
    BoardMineService,
    BoardNoticesService,
    BoardQueueService,
    BoardService,
  ],
  exports: [BoardLifecycleService],
})
export class BoardModule {}
