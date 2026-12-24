import { Module } from '@nestjs/common';
import { LIVE, type LiveConfig } from '../../config/live';
import { NotificationsModule } from '../notifications/notifications.module';
import { FakeAudioProvider } from './audio/fake-audio.provider';
import { LIVE_AUDIO, type LiveAudioProvider } from './audio/live-audio.provider';
import { LiveKitProvider } from './audio/livekit.provider';
import { LiveAdminService } from './live-admin.service';
import { LiveHostService } from './live-host.service';
import { LiveLifecycleService } from './live-lifecycle.service';
import { LiveNoticesService } from './live-notices.service';
import { LiveRoomsService } from './live-rooms.service';
import { LiveSyncService } from './live-sync.service';
import { LiveAdminController, LiveController } from './live.controller';
import { LiveSwitchGuard } from './live.guard';

/** ห้องสนทนาสด ใต้ปฏิเวธ (docs/PRD.md §16). Loaded always, reachable only while LIVE_ENABLED is on. */
@Module({
  imports: [NotificationsModule],
  controllers: [LiveController, LiveAdminController],
  providers: [
    LiveSwitchGuard,
    {
      provide: LIVE_AUDIO,
      inject: [LIVE],
      useFactory: (live: LiveConfig): LiveAudioProvider =>
        live.enabled && live.url
          ? new LiveKitProvider(live.url.ws, live.url.http, live.key, live.secret)
          : new FakeAudioProvider(),
    },
    LiveAdminService,
    LiveHostService,
    LiveLifecycleService,
    LiveNoticesService,
    LiveRoomsService,
    LiveSyncService,
  ],
})
export class LiveModule {}
