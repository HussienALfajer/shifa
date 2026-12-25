// Spec A-11b criteria 16, 19 (slice A-11b-04), with a real Centrifugo: the app's token opens the channels of
// today's turns alone, a press of «التالي» reaches it within two seconds, and what it hears says only
// that something moved.
import { PatientRealtimeToken } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  booked,
  NEXT_DAY,
  type OnlineWorld,
  onlineWorld,
  slot,
} from '../online-booking/support.ts';
import { called, nextOf } from '../queue/call-support.ts';
import { arrived, cardOf, moveTo, slotAt, today } from '../queue/support.ts';
import { startCentrifugo, type TestCentrifugo, testClient } from '../realtime/centrifugo.ts';
import { type App, type AppWorld, said, withApps } from './support.ts';

let centrifugo: TestCentrifugo;
let w: OnlineWorld & AppWorld;
beforeAll(async () => {
  centrifugo = await startCentrifugo();
  const { apiUrl, apiKey, tokenSecret } = centrifugo;
  const config = { apiUrl, apiKey, tokenSecret, wsPath: '/connection/websocket' };
  w = withApps(await onlineWorld(2028_01_07, {}, { realtime: { config, relay: true } }));
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
  await centrifugo.container.stop();
});

const tokenRaw = (app: App) => app.raw('GET', '/patient/realtime-token');

describe('the live turn', () => {
  it('is there on the day alone', async () => {
    const app = await w.phoneApp();
    expect(said(await tokenRaw(app))).toEqual([409, 'not_today']);
    await booked(w, app, slot('11:00', NEXT_DAY));
    expect(said(await tokenRaw(app))).toEqual([409, 'not_today']);
  });

  it('a press reaches the app within two seconds, and names nobody', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('09:30'));
    const first = await slotAt(w, w.dentist.membershipId, '09:00');
    await moveTo(w, '08:40');
    await arrived(w, first.id);
    const res = await tokenRaw(app);
    const { token, channels, url } = PatientRealtimeToken.parse(res.json());
    const { queueId } = cardOf(await today(w), w.dentist.membershipId);
    expect(channels).toEqual([`turn:${w.clinic.clinicId}:${queueId}`]);
    expect(url).toBe('/connection/websocket');
    const phone = await testClient(centrifugo.wsUrl, token);
    try {
      expect(phone.subscribed.map((s) => s.channel)).toEqual(channels);
      const before = phone.received.length;
      called(await nextOf(w, w.dentist.cookie, queueId));
      await phone.waitFor(before + 1, 2000);
      for (const { channel, data } of phone.received) {
        expect([channel, data]).toEqual([channels[0], { kind: 'turn' }]);
      }
    } finally {
      phone.close();
    }
    expect(mine.state).toBe('confirmed');
  });
});
