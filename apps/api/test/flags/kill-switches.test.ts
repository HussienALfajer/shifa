// The two kill switches of production (A-02 criterion 7): `queue.public_page` off for all answers
// the public QR read 503 and on again serves it; `realtime.staff` off answers the staff token 503
// `realtime_unavailable`, the answer the screens already poll on.
import { RealtimeToken } from '@shifa/contracts';
import { syntheticPhones } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { put } from '../entitlements/support.ts';
import { signedInAdmin } from '../platform/support.ts';
import { publicOf, publicStatus, publicWorld, tokenOf } from '../queue/public-support.ts';
import { type DayWorld, dayWorld, get } from '../queue/support.ts';

const phones = syntheticPhones(2026_12_23_02, 4);
let w: DayWorld;

beforeAll(async () => {
  w = await dayWorld(2026_12_23_01, {
    realtime: {
      config: {
        apiUrl: 'http://127.0.0.1:9',
        apiKey: 'synthetic-api-key',
        tokenSecret: 'synthetic-token-secret-of-32-characters',
        wsPath: '/connection/websocket',
      },
    },
  });
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const turn = async (key: string, mode: 'on' | 'off') => {
  // The day world moved the clock past the first admin's idle limit: each change signs one in.
  const admin = await signedInAdmin(w.world.app, w.clock, phones.pop() ?? '');
  const body = { mode, reason: 'تجربة مفتاح الإيقاف في الاختبار' };
  const res = await put(w.world.app, `/platform/flags/${key}`, body, admin.cookie);
  if (res.statusCode !== 200) throw new Error(`flag: ${String(res.statusCode)} ${res.body}`);
};

describe('the kill switches', () => {
  it('queue.public_page: off answers 503, on again serves the ticket', async () => {
    const { tickets } = await publicWorld(w);
    const token = tokenOf(tickets[0]?.url ?? '');
    publicStatus(await publicOf(w.world.app, token));
    await turn('queue.public_page', 'off');
    const off = await publicOf(w.world.app, token);
    expect(off.statusCode).toBe(503);
    expect(off.json()).toMatchObject({ error: { code: 'service_unavailable' } });
    await turn('queue.public_page', 'on');
    publicStatus(await publicOf(w.world.app, token));
  });

  it('realtime.staff: off answers realtime_unavailable, on again gives a token', async () => {
    const token = () => get(w.world.app, '/realtime/token', w.desk.cookie);
    RealtimeToken.parse((await token()).json());
    await turn('realtime.staff', 'off');
    const off = await token();
    expect(off.statusCode).toBe(503);
    expect(off.json()).toMatchObject({ error: { code: 'realtime_unavailable' } });
    await turn('realtime.staff', 'on');
    RealtimeToken.parse((await token()).json());
  });
});
