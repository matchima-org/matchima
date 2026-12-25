import {
  assertBoardReady,
  assertContentFakeAllowed,
  assertLiveReady,
  FakeInProductionError,
  InvalidSiteModeError,
  liveSocketOrigin,
  parseSiteMode,
} from '@matchima/shared';
import { authProviderFromEnv } from '../modules/auth/auth-provider';
import { loadEnv } from './env';

type EnvFile = Record<string, string | undefined>;
export interface EnvFiles {
  api?: EnvFile;
  web?: EnvFile;
}

/** `stops`: the app would not start. `refuses`: it starts, and this part of it answers with an error. Names, no values. */
export interface EnvReport {
  stops: string[];
  refuses: string[];
}

/** What a check says when it fails. A wrong SITE_MODE is the one message that repeats the value it was given. */
function complaint(check: () => unknown): string | null {
  try {
    check();
    return null;
  } catch (e) {
    if (e instanceof InvalidSiteModeError) return 'SITE_MODE: live หรือ preview เท่านั้น';
    return (e as Error).message;
  }
}

/** Whether a content stand-in would refuse to answer with this SITE_MODE (the guard the stand-ins call themselves). */
const refused = (siteMode: string | undefined): boolean => {
  try {
    assertContentFakeAllowed('', 'production', parseSiteMode(siteMode));
    return false;
  } catch (e) {
    return e instanceof FakeInProductionError;
  }
};

const isOn = (v: string | undefined) => v === 'true';
/** Kept the same in both apps (docs/DEPLOY.md §7, §8), as the apps read them: a switch left empty is a switch off. */
const SAME: Record<string, (v: string | undefined) => unknown> = {
  SITE_MODE: (v) => (complaint(() => parseSiteMode(v)) ? null : parseSiteMode(v)),
  BOARD_ENABLED: isOn,
  LIVE_ENABLED: isOn,
};

/**
 * What would happen if the apps started in production with these env files (PO 2026-12-25, order ก9). It runs the checks
 * the apps run when they start: `loadEnv` and the choice of the sign-in for the api, `assertBoardReady` and
 * `assertLiveReady` for the web app (apps/web/src/instrumentation.ts). Nothing is started and nothing is connected to.
 */
export function checkEnvFiles({ api, web }: EnvFiles): EnvReport {
  const stops: string[] = [];
  const refuses: string[] = [];
  const add = (list: string[], app: string, text: string | null) => {
    if (text) list.push(`[${app}] ${text}`);
  };
  // The containers set NODE_ENV themselves (platform/compose.yml), so what a file says about it counts for nothing.
  const asProduction = (file: EnvFile) => ({ ...file, NODE_ENV: 'production' });

  if (api) {
    const wrong = complaint(() => {
      authProviderFromEnv(loadEnv(asProduction(api)));
    });
    add(stops, 'api', wrong);
    if (!wrong && refused(api.SITE_MODE))
      add(refuses, 'api', 'อ่านสลิป: มีแต่ตัวจำลอง (SLIP_VERIFIER) จึงรับร่วมบุญไม่ได้');
  }
  if (web) {
    const env = asProduction(web);
    const mode = complaint(() => parseSiteMode(web.SITE_MODE));
    add(stops, 'web', mode);
    if (!mode) {
      add(
        stops,
        'web',
        complaint(() => assertBoardReady(env)),
      );
      add(
        stops,
        'web',
        complaint(() => assertLiveReady(env)),
      );
      const arnon = web.CORPUS_PROVIDER === 'arnon';
      if (arnon && !/^https:\/\//.test(web.KNOWLEDGE_API_URL ?? ''))
        add(refuses, 'web', 'หอไตรและค้นหา: KNOWLEDGE_API_URL ต้องเป็นที่อยู่ https');
      if (refused(web.SITE_MODE)) {
        if (!arnon) add(refuses, 'web', 'หอไตรและค้นหา: CORPUS_PROVIDER ไม่ใช่คลังจริง ใช้ตัวจำลองไม่ได้');
        add(refuses, 'web', 'ถาม AI: มีแต่ตัวจำลอง');
        if (web.SUPPORT_ENABLED === 'true')
          add(refuses, 'web', 'SUPPORT_ENABLED: ตัวรับสลิปของ /support มีแต่ตัวจำลอง');
      }
    }
    if (Object.keys(web).some((k) => /^LIVEKIT_API_/.test(k) && web[k]))
      add(refuses, 'web', 'LIVEKIT_API_KEY และ LIVEKIT_API_SECRET ต้องไม่อยู่ในไฟล์ของ web');
  }
  if (api && web) {
    const same = { ...SAME };
    if (isOn(api.LIVE_ENABLED)) same.LIVEKIT_URL = (v) => liveSocketOrigin(v)?.ws;
    for (const [k, read] of Object.entries(same))
      if (read(api[k]) !== read(web[k])) refuses.push(`[api + web] ${k}: สองไฟล์ตั้งไว้ไม่เหมือนกัน`);
  }
  return { stops, refuses };
}
