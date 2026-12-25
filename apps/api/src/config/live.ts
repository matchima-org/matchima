import { type LiveAudioProviderName, liveSocketOrigin } from '@matchima/shared';
import type { Env } from './env';

export const LIVE = Symbol('LIVE');

/** Everything the live rooms need to know from the environment. */
export interface LiveConfig {
  enabled: boolean;
  provider: LiveAudioProviderName;
  /** The sound provider's address: `ws` for browsers, `http` for this api. null with the fake. */
  url: { ws: string; http: string } | null;
  key: string;
  secret: string;
  /** A room closes by itself after this many seconds without a host (owner decision 2). */
  graceSeconds: number;
  /**
   * How many may listen in one room (PO 2026-12-25, MO-13-19): the most the team may give a room, and what a room has
   * when the team gave it none.
   */
  maxListeners: number;
}

/** env.ts has already refused to start with a part missing; with the switch off nothing here is ever read. */
export function liveConfigFromEnv(env: Env): LiveConfig {
  const provider = env.LIVE_AUDIO_PROVIDER ?? 'fake';
  return {
    enabled: env.LIVE_ENABLED && env.SITE_MODE !== 'preview',
    provider,
    url: provider === 'livekit' ? liveSocketOrigin(env.LIVEKIT_URL) : null,
    key: env.LIVEKIT_API_KEY ?? '',
    secret: env.LIVEKIT_API_SECRET ?? '',
    graceSeconds: env.LIVE_HOST_GRACE_SECONDS ?? 0,
    maxListeners: env.LIVE_ROOM_MAX_LISTENERS ?? 0,
  };
}
