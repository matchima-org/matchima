import type { BoardConfigView } from '@matchima/shared';
import type { Env } from './env';

export const BOARD = Symbol('BOARD');

/** Everything the board module needs to know from the environment. */
export interface BoardConfig extends BoardConfigView {
  enabled: boolean;
}

/**
 * A file part is on only when it can work and the owner has set both of its limits: with STORAGE_DRIVER=none, or a
 * limit missing, pictures and sound are hidden on the page and refused here. No limit is ever built in.
 */
export function boardConfigFromEnv(env: Env): BoardConfig {
  const storage = env.STORAGE_DRIVER !== 'none';
  return {
    enabled: env.BOARD_ENABLED && env.SITE_MODE !== 'preview',
    image:
      storage && env.BOARD_IMAGE_MAX_COUNT && env.BOARD_IMAGE_MAX_MB
        ? { maxCount: env.BOARD_IMAGE_MAX_COUNT, maxMb: env.BOARD_IMAGE_MAX_MB }
        : null,
    audio:
      storage && env.BOARD_AUDIO_MAX_MINUTES && env.BOARD_AUDIO_MAX_MB
        ? { maxMinutes: env.BOARD_AUDIO_MAX_MINUTES, maxMb: env.BOARD_AUDIO_MAX_MB }
        : null,
    videoHosts: env.BOARD_VIDEO_HOSTS,
    readerDelayHours: env.BOARD_READER_DELAY_HOURS ?? null,
  };
}
