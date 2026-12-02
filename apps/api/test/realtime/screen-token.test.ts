// Spec A-05 criterion 19 (slice A-05-06; contract row «شاشة الانتظار» Live and polling), with
// Centrifugo in Testcontainers: `GET /screen/realtime-token` gives the paired TV a 5-minute token
// for its own channel `screen:<tenant>:<screen>` (server-side subscription), `sub` the screen; a
// call reaches the TV as `{ kind: "call", callId }` after commit; revoking the screen disconnects
// the TV at once and its next token request answers 401 `screen_revoked`.
import { ScreenRealtimeToken } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { called, nextOf } from '../queue/call-support.ts';
import { pairedScreen, revokeOf, screenChannel, screenTokenOf } from '../queue/screen-support.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { startCentrifugo, type TestCentrifugo, type TestClient, testClient } from './centrifugo.ts';

let centrifugo: TestCentrifugo;
let w: DayWorld;
let doctor: Member;
let screen = { id: '', token: '' };

const claimsOf = (token: string) =>
  JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as {
    sub: string;
    exp: number;
    channels: string[];
  };

async function channelToken() {
  const res = await screenTokenOf(w.world.app, screen.token);
  if (res.statusCode !== 200) throw new Error(`token: ${String(res.statusCode)} ${res.body}`);
  return ScreenRealtimeToken.parse(res.json());
}

beforeAll(async () => {
  centrifugo = await startCentrifugo();
  w = await dayWorld(2026_12_06_04, {
    realtime: {
      config: {
        apiUrl: centrifugo.apiUrl,
        apiKey: centrifugo.apiKey,
        tokenSecret: centrifugo.tokenSecret,
        wsPath: '/connection/websocket',
      },
      relay: true,
    },
  });
  doctor = await w.doctor();
  const paired = await pairedScreen(w, 'شاشة الصالة', {
    showBy: 'doctor',
    memberIds: [doctor.membershipId],
  });
  screen = { id: paired.screen.id, token: paired.token };
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
  await centrifugo.container.stop();
});

describe('GET /screen/realtime-token', () => {
  it('names the screen’s own channel for 5 minutes, signed for the screen', async () => {
    const before = Math.floor(Date.now() / 1000);
    const body = await channelToken();
    const channel = screenChannel(w.clinic.clinicId, screen.id);
    expect(body.channels).toEqual([channel]);
    const claims = claimsOf(body.token);
    expect(claims.sub).toBe(`screen:${screen.id}`);
    expect(claims.channels).toEqual([channel]);
    expect(claims.exp - before).toBeGreaterThanOrEqual(299);
    expect(claims.exp - before).toBeLessThanOrEqual(301);
    expect(Object.keys(claims).sort()).toEqual(['channels', 'exp', 'iat', 'sub']);
  });
});

describe('live', () => {
  let client: TestClient;

  beforeAll(async () => {
    client = await testClient(centrifugo.wsUrl, (await channelToken()).token);
  });

  afterAll(() => {
    client.close();
  });

  it('subscribes the TV to its channel and delivers a call after commit', async () => {
    await new Promise((r) => setTimeout(r, 200));
    expect(client.subscribed.map((s) => s.channel)).toEqual([
      screenChannel(w.clinic.clinicId, screen.id),
    ]);
    const id = (await slotAt(w, doctor.membershipId, '09:00')).id;
    await moveTo(w, '08:50');
    await arrived(w, id);
    const queueId = cardOf(await today(w), doctor.membershipId).queueId;
    const call = called(await nextOf(w, w.desk.cookie, queueId)).call;
    await client.waitFor(1);
    const deadline = Date.now() + 5000;
    while (!client.received.some((r) => (r.data as { kind?: string }).kind === 'call')) {
      if (Date.now() > deadline) throw new Error('no call signal');
      await new Promise((r) => setTimeout(r, 50));
    }
    const signal = client.received.find((r) => (r.data as { kind?: string }).kind === 'call');
    expect(signal?.data).toEqual({ kind: 'call', callId: call?.callId });
  });

  it('disconnects the TV when the screen is revoked; a new token answers 401', async () => {
    const gone = new Promise<void>((resolve) => {
      client.client.once('disconnected', () => {
        resolve();
      });
    });
    expect((await revokeOf(w, screen.id)).statusCode).toBe(204);
    await Promise.race([
      gone,
      new Promise((_, reject) =>
        setTimeout(() => {
          reject(new Error('still connected'));
        }, 5000),
      ),
    ]);
    const res = await screenTokenOf(w.world.app, screen.token);
    expect(res.statusCode).toBe(401);
    expect(errorOf(res).code).toBe('screen_revoked');
  });
});
