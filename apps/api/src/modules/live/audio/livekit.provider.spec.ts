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

/** PO 2026-12-25, MO-13-19. What the server does with the number is tested against a real one in apps/web/e2e-live. */
describe('LiveKit room', () => {
  const provider = (
    there: { maxParticipants: number; numParticipants: number }[],
    inside: { identity: string; tracks: [] }[] = [],
  ) => {
    const p = new LiveKitProvider('ws://127.0.0.1:1', 'http://127.0.0.1:1', 'key', 'x'.repeat(32));
    const calls: [string, unknown][] = [];
    Object.defineProperty(p, 'rooms', {
      value: {
        createRoom: (o: unknown) => (calls.push(['createRoom', o]), Promise.resolve(there.shift())),
        listParticipants: () => Promise.resolve(inside),
        deleteRoom: (name: string) => (calls.push(['deleteRoom', name]), Promise.resolve()),
      },
    });
    return { p, calls };
  };
  const made = {
    name: 'matchima-room-1',
    emptyTimeout: 3600,
    departureTimeout: 3600,
    maxParticipants: 104,
  };

  it('is made for as many people as the api says, and asked for nothing else', async () => {
    const { p, calls } = provider([{ maxParticipants: 104, numParticipants: 0 }]);
    await p.openRoom('room-1', 104);
    expect(calls).toEqual([['createRoom', made]]);
  });
  it('that was made for another number is made anew while nobody is in it', async () => {
    const { p, calls } = provider([
      { maxParticipants: 31, numParticipants: 0 },
      { maxParticipants: 104, numParticipants: 0 },
    ]);
    await p.openRoom('room-1', 104);
    expect(calls).toEqual([
      ['createRoom', made],
      ['deleteRoom', 'matchima-room-1'],
      ['createRoom', made],
    ]);
  });
  it('that has someone in it is left as it is: nobody is thrown out for a number', async () => {
    const { p, calls } = provider([{ maxParticipants: 31, numParticipants: 2 }]);
    await p.openRoom('room-1', 104);
    expect(calls).toEqual([['createRoom', made]]);
    // the count that comes with the room is behind, the list of who is there is not
    const late = provider(
      [{ maxParticipants: 31, numParticipants: 0 }],
      [{ identity: 'person-1', tracks: [] }],
    );
    await late.p.openRoom('room-1', 104);
    expect(late.calls).toEqual([['createRoom', made]]);
  });
});
