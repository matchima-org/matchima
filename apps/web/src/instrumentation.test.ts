import { BOARD_TEXTS, LIVE_TEXTS } from '@matchima/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { register } from './instrumentation';

describe('start of the web server', () => {
  const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
  const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  beforeEach(() => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('NODE_ENV', 'production');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('refuses in production while ลานสนทนา is on and a legal text is still a [ช่องว่าง]', async () => {
    // when the lawyer's texts arrive this test must change with them, on purpose
    expect(Object.values(BOARD_TEXTS).every((x) => x.startsWith('['))).toBe(true);
    vi.stubEnv('BOARD_ENABLED', 'true');
    await register();
    expect(exit).toHaveBeenCalledWith(1);
    expect(String(said.mock.calls[0]?.[0])).toContain('BOARD_ENABLED');
  });
  it('refuses the same way for ห้องสนทนาสด, and names what is missing without its value', async () => {
    expect(Object.values(LIVE_TEXTS).every((x) => x.startsWith('['))).toBe(true);
    vi.stubEnv('LIVE_ENABLED', 'true');
    vi.stubEnv('LIVEKIT_URL', 'ws://sound.example.com');
    await register();
    expect(exit).toHaveBeenCalledWith(1);
    const words = String(said.mock.calls[0]?.[0]);
    expect(words).toContain('LIVE_ENABLED');
    expect(words).toContain('LIVEKIT_URL must be a wss:// address');
    expect(words).not.toContain('sound.example.com');
  });
  it('starts with the switches off, in preview and in development', async () => {
    await register();
    vi.stubEnv('BOARD_ENABLED', 'true');
    vi.stubEnv('LIVE_ENABLED', 'true');
    vi.stubEnv('SITE_MODE', 'preview');
    await register();
    vi.stubEnv('SITE_MODE', 'live');
    vi.stubEnv('NODE_ENV', 'development');
    await register();
    expect(exit).not.toHaveBeenCalled();
  });
});
