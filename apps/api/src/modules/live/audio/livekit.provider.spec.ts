import { TokenVerifier } from 'livekit-server-sdk';
import { LiveKitProvider } from './livekit.provider';

/** The pass itself. What the server does with it is tested against a real one in apps/web/e2e-live. */
describe('LiveKit pass', () => {
  const secret = 'test-only-0123456789abcdef0123456789abcdef';
  const p = new LiveKitProvider('ws://127.0.0.1:1', 'http://127.0.0.1:1', 'key', secret);

  it('lets one person into one room for a minute, to listen, whoever they are', async () => {
    const claims = await new TokenVerifier('key', secret).verify(
      await p.token('room-1', 'person-1'),
    );
    expect(claims.sub).toBe('person-1');
    expect(claims.exp! - claims.nbf!).toBe(60);
    expect(claims.video).toEqual({
      roomJoin: true,
      room: 'matchima-room-1',
      canPublish: false,
      canPublishData: false,
      canPublishSources: [],
      canSubscribe: true,
      canUpdateOwnMetadata: false,
    });
    // No name goes to the provider, and no right to run or record anything.
    expect(claims.name).toBeUndefined();
    expect(JSON.stringify(claims)).not.toMatch(
      /roomAdmin|roomCreate|roomList|roomRecord|recorder|ingress|egress/i,
    );
  });
});
