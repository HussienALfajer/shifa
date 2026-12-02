// Spec A-05 criterion 20 at transport level (slice A-05-05; the browser case is A-05-11's
// end-to-end): with the relay running in the API, a press of «التالي» (and its undo) reaches a
// second client subscribed with its own token within 2 s; 20 presses, the 95th percentile
// asserted. The signal is the occurrence's new version, the one the press answered with.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { called, nextOf, undoOf } from '../queue/call-support.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  dayWorld,
  get,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { startCentrifugo, type TestCentrifugo, type TestClient, testClient } from './centrifugo.ts';

let centrifugo: TestCentrifugo;
let w: DayWorld;
let doctor: Member;
let screen: TestClient;

/** Resolves with the time the signal of `version` reached the second client. */
function arrivalOf(version: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`version ${String(version)} never arrived`));
    }, 5000);
    const check = () => {
      if (screen.received.some((r) => (r.data as { version: number }).version === version)) {
        clearTimeout(timer);
        resolve(performance.now());
        return;
      }
      setTimeout(check, 5);
    };
    check();
  });
}

beforeAll(async () => {
  centrifugo = await startCentrifugo();
  w = await dayWorld(2026_12_05_09, {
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
  const a = await slotAt(w, doctor.membershipId, '09:00');
  await moveTo(w, '08:40');
  await arrived(w, a.id);
  await moveTo(w, '09:05');
  // The second client: the doctor's own screen, with the doctor's own token.
  const res = await get(w.world.app, '/realtime/token', doctor.cookie);
  const { token } = res.json<{ token: string }>();
  screen = await testClient(centrifugo.wsUrl, token);
}, 180_000);

afterAll(async () => {
  screen.close();
  await w.world.app.app.close();
  await centrifugo.container.stop();
});

describe('latency', () => {
  it('a press reaches the second client within 2 s (95th percentile of 20)', async () => {
    const queueId = cardOf(await today(w), doctor.membershipId).queueId;
    const times: number[] = [];
    for (let i = 0; i < 10; i++) {
      const start = performance.now();
      const res = called(await nextOf(w, w.desk.cookie, queueId));
      times.push((await arrivalOf(res.card.version)) - start);
      const undoStart = performance.now();
      const undo = await undoOf(w, w.desk.cookie, res.call?.callId ?? '');
      expect(undo.statusCode).toBe(200);
      const version = undo.json<{ card: { version: number } }>().card.version;
      times.push((await arrivalOf(version)) - undoStart);
    }
    expect(times).toHaveLength(20);
    const sorted = [...times].sort((x, y) => x - y);
    const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1] ?? Number.POSITIVE_INFINITY;
    expect(p95).toBeLessThanOrEqual(2000);
  }, 120_000);
});
