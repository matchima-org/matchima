import { z } from 'zod';
import {
  blankBoardTexts,
  BoardNotReadyError,
  DEFAULT_POLICY,
  EXPIRED_POLICIES,
  LIVE_AUDIO_PROVIDERS,
  LIVE_COUNT_MAX,
  LIVE_TEXTS,
  LiveNotReadyError,
  liveProblems,
  liveSocketOrigin,
  SITE_MODES,
  type PolicyConfig,
} from '@matchima/shared';

const bool = (d: boolean) =>
  z
    .enum(['true', 'false', '1', '0', ''])
    .optional()
    // `FLAG=` (empty, as copied from .env.example) means "use the default"
    .transform((v) => (v === undefined || v === '' ? d : v === 'true' || v === '1'));

/** A limit the owner has not set yet stays undefined; it never becomes 0 or a built-in number. */
const optionalInt = (min: number, max: number, why?: string) =>
  z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.coerce.number().int().min(min).max(max, why).optional(),
  );
/** nginx, the web proxy and the upload parser all stop at 10-11 MB (bootstrap.ts MAX_UPLOAD_BYTES). */
const UPLOAD_CAP = 'uploads stop at 10 MB (nginx, web proxy, api); raise those first';
const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    /**
     * live (default) | preview (DECISIONS MO-9-2): preview = every write is refused (403 PREVIEW_READ_ONLY), nobody
     * can sign in, jobs are off. Lets matchima.org be shown before LINE, storage and the slip reader exist.
     */
    SITE_MODE: z.preprocess((v) => (v === '' ? undefined : v), z.enum(SITE_MODES).default('live')),
    DATABASE_URL: z.string().min(1),
    WEB_ORIGIN: z.string().default('http://localhost:3000'),
    JWT_SECRET: z.string().min(32),
    ADMIN_JWT_SECRET: z.string().min(32),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().default(30),
    ADMIN_SESSION_TTL_SECONDS: z.coerce
      .number()
      .int()
      .default(8 * 3600),
    /** `disabled` (preview only): every sign-in is refused. */
    AUTH_PROVIDER: z.enum(['fake', 'line', 'disabled']).default('fake'),
    LINE_LOGIN_CHANNEL_ID: z.string().optional(),
    NOTIFIER: z.enum(['fake', 'line']).default('fake'),
    LINE_CHANNEL_ACCESS_TOKEN: z.string().optional(),
    LIFF_URL: z.string().default('http://localhost:3000/liff'),
    SLIP_VERIFIER: z.enum(['fake']).default('fake'),
    /** `none` (preview only): nothing can be stored or read; preview never writes. */
    STORAGE_DRIVER: z.enum(['s3', 'memory', 'none']).default('s3'),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default('auto'),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_PUBLIC_BUCKET: z.string().default('matchima-public'),
    S3_PRIVATE_BUCKET: z.string().default('matchima-private'),
    S3_PUBLIC_BASE_URL: z.string().default('http://localhost:9000/matchima-public'),
    S3_FORCE_PATH_STYLE: bool(true),
    SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(120),
    POLICY_TEMPLE_FUND_ENABLED: bool(DEFAULT_POLICY.templeFundEnabled),
    POLICY_EXPIRED: z.enum(EXPIRED_POLICIES).default(DEFAULT_POLICY.expiredPolicy),
    POLICY_PLATFORM_FEE_BPS: z.coerce
      .number()
      .int()
      .min(0)
      .max(0, 'C5/D5: no deduction from donations in MVP')
      .default(0),
    POLICY_PROOF_DUE_DAYS: z.coerce.number().int().min(1).default(DEFAULT_POLICY.proofDueDays),
    POLICY_PROOF_ESCALATION_DAYS: z.coerce
      .number()
      .int()
      .min(1)
      .default(DEFAULT_POLICY.proofEscalationDays),
    POLICY_PROOF_REMINDER_DAYS: z
      .string()
      .default(DEFAULT_POLICY.proofReminderDays.join(','))
      .transform((s) => s.split(',').filter(Boolean).map(Number)),
    POLICY_REPORT_AUTO_PAUSE: bool(DEFAULT_POLICY.reportAutoPause),
    JOBS_ENABLED: bool(true),
    /** Swagger UI at /docs. Default: on outside production, off in production. */
    // Empty = default (on outside production, off in production); see bootstrap.ts
    API_DOCS_ENABLED: z.enum(['true', 'false', '1', '0', '']).optional(),
    /** Rich menu ids printed by `pnpm richmenu:deploy`; per-user linking after a sangha role is granted (outbox). */
    /** Informational: the visitor menu is LINE's default, nobody is linked to it. */
    RICHMENU_VISITOR_ID: z.string().optional(),
    RICHMENU_MEMBER_ID: z.string().optional(),
    RICHMENU_SANGHA_ID: z.string().optional(),
    /** ลานสนทนา: exactly "true" opens it, same rule as the web (shared boardEnabled). Preview forces it off. */
    BOARD_ENABLED: z
      .enum(['true', 'false', ''])
      .optional()
      .transform((v) => v === 'true'),
    /** Owner's limits. Unset = that part of the form is hidden and refused. */
    BOARD_IMAGE_MAX_COUNT: optionalInt(1, 20),
    BOARD_IMAGE_MAX_MB: optionalInt(1, 10, UPLOAD_CAP),
    BOARD_AUDIO_MAX_MINUTES: optionalInt(1, 180),
    BOARD_AUDIO_MAX_MB: optionalInt(1, 10, UPLOAD_CAP),
    /** Comma-separated domains whose links are accepted (subdomains included). Empty = the video part is hidden. */
    BOARD_VIDEO_HOSTS: z
      .string()
      .default('')
      .transform((s) =>
        s
          .split(',')
          .map((h) => h.trim().toLowerCase())
          .filter(Boolean),
      )
      .refine((l) => l.every((h) => HOST.test(h)), 'domains only, e.g. video.example.com'),
    /** Unset = only threads a moderator approved show in the reading room. */
    BOARD_READER_DELAY_HOURS: optionalInt(0, 24 * 365),
    /** ห้องสนทนาสด: exactly "true" opens it, same rule as the web (shared liveEnabled). Preview forces it off. */
    LIVE_ENABLED: z
      .enum(['true', 'false', ''])
      .optional()
      .transform((v) => v === 'true'),
    /** Who carries the sound. No default: the owner chose LiveKit. `fake` = no sound at all, tests only. */
    LIVE_AUDIO_PROVIDER: z.preprocess(
      (v) => (v === '' ? undefined : v),
      z.enum(LIVE_AUDIO_PROVIDERS).optional(),
    ),
    /** ws(s) address browsers open; this api calls the same host over http(s). The two keys never leave this api. */
    LIVEKIT_URL: z.string().optional(),
    LIVEKIT_API_KEY: z.string().optional(),
    LIVEKIT_API_SECRET: z.string().optional(),
    /** A room closes by itself after this long without a host. The owner's number: none is built in. */
    LIVE_HOST_GRACE_SECONDS: optionalInt(5, 3600),
    /**
     * จำนวนผู้เข้าห้องสูงสุด (PO 2026-12-25, MO-13-19): how many may listen in one room. The most the team may give a
     * room, and what a room has when the team gave it none. The owner's number: none is built in.
     */
    LIVE_ROOM_MAX_LISTENERS: optionalInt(1, LIVE_COUNT_MAX),
  })
  .superRefine((e, ctx) => {
    const preview = e.SITE_MODE === 'preview';
    if (e.NODE_ENV === 'production' && e.BOARD_ENABLED && !preview) {
      const blanks = blankBoardTexts();
      if (blanks.length)
        ctx.addIssue({
          code: 'custom',
          path: ['BOARD_ENABLED'],
          message: new BoardNotReadyError(blanks).message,
        });
    }
    if (e.LIVE_ENABLED && !preview) {
      const issue = (key: string, message: string) =>
        ctx.addIssue({ code: 'custom', path: [key], message });
      if (e.NODE_ENV === 'production') {
        const missing = liveProblems(
          {
            LIVE_AUDIO_PROVIDER: e.LIVE_AUDIO_PROVIDER,
            LIVEKIT_URL: e.LIVEKIT_URL,
            LIVEKIT_API_KEY: e.LIVEKIT_API_KEY,
            LIVEKIT_API_SECRET: e.LIVEKIT_API_SECRET,
            LIVE_HOST_GRACE_SECONDS: e.LIVE_HOST_GRACE_SECONDS?.toString(),
            LIVE_ROOM_MAX_LISTENERS: e.LIVE_ROOM_MAX_LISTENERS?.toString(),
          },
          LIVE_TEXTS,
          'api',
        );
        if (!e.JOBS_ENABLED) missing.push('JOBS_ENABLED must be true: rooms close by themselves');
        if (missing.length) issue('LIVE_ENABLED', new LiveNotReadyError(missing).message);
      } else {
        if (!e.LIVE_AUDIO_PROVIDER)
          issue('LIVE_AUDIO_PROVIDER', 'livekit or fake; required while LIVE_ENABLED=true');
        if (e.LIVE_HOST_GRACE_SECONDS === undefined)
          issue(
            'LIVE_HOST_GRACE_SECONDS',
            'required while LIVE_ENABLED=true; no number is built in',
          );
        if (e.LIVE_ROOM_MAX_LISTENERS === undefined)
          issue(
            'LIVE_ROOM_MAX_LISTENERS',
            'required while LIVE_ENABLED=true; no number is built in',
          );
        if (e.LIVE_AUDIO_PROVIDER === 'livekit') {
          if (!liveSocketOrigin(e.LIVEKIT_URL))
            issue('LIVEKIT_URL', 'ws://host:port or wss://host, nothing after the host');
          for (const k of ['LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const)
            if (!e[k]) issue(k, 'required when LIVE_AUDIO_PROVIDER=livekit');
        }
      }
    }
    if (e.AUTH_PROVIDER === 'disabled' && !preview)
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_PROVIDER'],
        message: 'AUTH_PROVIDER=disabled is only for SITE_MODE=preview',
      });
    if (e.STORAGE_DRIVER === 'none' && !preview)
      ctx.addIssue({
        code: 'custom',
        path: ['STORAGE_DRIVER'],
        message: 'STORAGE_DRIVER=none is only for SITE_MODE=preview',
      });
    if (preview && e.JOBS_ENABLED)
      ctx.addIssue({
        code: 'custom',
        path: ['JOBS_ENABLED'],
        message: 'jobs write to the database; set JOBS_ENABLED=false in SITE_MODE=preview',
      });
    if (e.NODE_ENV === 'production') {
      if (e.AUTH_PROVIDER === 'fake')
        ctx.addIssue({
          code: 'custom',
          path: ['AUTH_PROVIDER'],
          message: 'fake auth is not allowed in production',
        });
      if (e.NOTIFIER === 'line' && !e.LINE_CHANNEL_ACCESS_TOKEN)
        ctx.addIssue({
          code: 'custom',
          path: ['LINE_CHANNEL_ACCESS_TOKEN'],
          message: 'required when NOTIFIER=line',
        });
      // preview sends nothing (no writes, no jobs), so the in-memory fake notifier is allowed there only
      if (e.NOTIFIER === 'fake' && !preview)
        ctx.addIssue({
          code: 'custom',
          path: ['NOTIFIER'],
          message: 'fake notifier is not allowed in production',
        });
      if (e.STORAGE_DRIVER === 'memory')
        ctx.addIssue({
          code: 'custom',
          path: ['STORAGE_DRIVER'],
          message: 'memory storage is not allowed in production',
        });
      if (e.JWT_SECRET.startsWith('change-me'))
        ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'set a real secret' });
      if (e.ADMIN_JWT_SECRET.startsWith('change-me'))
        ctx.addIssue({ code: 'custom', path: ['ADMIN_JWT_SECRET'], message: 'set a real secret' });
    }
    if (e.POLICY_PROOF_ESCALATION_DAYS <= e.POLICY_PROOF_DUE_DAYS)
      ctx.addIssue({
        code: 'custom',
        path: ['POLICY_PROOF_ESCALATION_DAYS'],
        message: 'must be greater than POLICY_PROOF_DUE_DAYS',
      });
  });

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const r = EnvSchema.safeParse(source);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${msg}`);
  }
  return r.data;
}

export function policyFromEnv(env: Env): PolicyConfig {
  return {
    templeFundEnabled: env.POLICY_TEMPLE_FUND_ENABLED,
    expiredPolicy: env.POLICY_EXPIRED,
    stopAtTarget: true,
    platformFeeBps: env.POLICY_PLATFORM_FEE_BPS,
    proofDueDays: env.POLICY_PROOF_DUE_DAYS,
    proofEscalationDays: env.POLICY_PROOF_ESCALATION_DAYS,
    proofReminderDays: env.POLICY_PROOF_REMINDER_DAYS,
    inviteCodeValidDays: DEFAULT_POLICY.inviteCodeValidDays,
    reportAutoPause: env.POLICY_REPORT_AUTO_PAUSE,
  };
}
