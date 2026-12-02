// Helpers for the A-05-06 screen tests: the owner's screen routes, the TV's pairing (a code, its
// poll, the device token), the screen's read with its token, and the clinic's screen rows and
// signals read as the superuser.
import {
  QueueScreenList,
  QueueScreenResult,
  ScreenPairingCode,
  ScreenPairingState,
  ScreenState,
} from '@shifa/contracts';
import { queueScreen, realtimeOutbox, screenPairing } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { patch } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import { type DayWorld, get, post } from './support.ts';

export const ANDROID_TV_UA =
  'Mozilla/5.0 (Linux; Android 11; BRAVIA 4K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
export const FULLY_KIOSK_UA =
  'Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Safari/537.36 Fully Kiosk Browser';

let ipSeed = 0;
/** A fresh documentation-range address per call, so the rate limit of one test spares the rest. */
export function freshIp(): string {
  ipSeed += 1;
  return `198.51.${String(Math.floor(ipSeed / 250))}.${String((ipSeed % 250) + 1)}`;
}

const ok = (res: LightMyRequestResponse, status: number, what: string): unknown => {
  if (res.statusCode !== status) throw new Error(`${what}: ${String(res.statusCode)} ${res.body}`);
  return res.json<unknown>();
};

// The TV (public routes).

export const codeOf = (app: TestApp, ip = freshIp(), userAgent = ANDROID_TV_UA) =>
  app.app.inject({
    method: 'POST',
    url: '/screen-devices/pairing-codes',
    remoteAddress: ip,
    headers: { 'user-agent': userAgent, 'content-type': 'application/json' },
    payload: {},
  });

export async function tvCode(app: TestApp, ip?: string, userAgent?: string) {
  return ScreenPairingCode.parse(ok(await codeOf(app, ip, userAgent), 201, 'pairing code'));
}

export const pollOf = (app: TestApp, pollToken: string) =>
  app.app.inject({
    method: 'POST',
    url: '/screen-devices/pairing-codes/poll',
    headers: { 'content-type': 'application/json' },
    payload: { pollToken },
  });

export async function polled(app: TestApp, pollToken: string) {
  return ScreenPairingState.parse(ok(await pollOf(app, pollToken), 200, 'poll'));
}

/** `GET /screen/state` with `Authorization: Screen <token>` (none when token is null). */
export const stateOf = (app: TestApp, token: string | null, query = '') =>
  app.app.inject({
    method: 'GET',
    url: `/screen/state${query}`,
    headers: token === null ? {} : { authorization: `Screen ${token}` },
  });

export async function screenState(app: TestApp, token: string, query = '') {
  return ScreenState.parse(ok(await stateOf(app, token, query), 200, 'screen state'));
}

export const screenTokenOf = (app: TestApp, token: string | null) =>
  app.app.inject({
    method: 'GET',
    url: '/screen/realtime-token',
    headers: token === null ? {} : { authorization: `Screen ${token}` },
  });

// The owner (and reception for the test).

export const listOf = (w: DayWorld, cookie = w.owner, branchId = w.clinic.branchId) =>
  get(w.world.app, `/queue/screens?branchId=${branchId}`, cookie);

export async function screens(w: DayWorld, cookie = w.owner) {
  return QueueScreenList.parse(ok(await listOf(w, cookie), 200, 'screens')).items;
}

export const createOf = (w: DayWorld, body: Record<string, unknown>, cookie = w.owner) =>
  post(w.world.app, '/queue/screens', { branchId: w.clinic.branchId, ...body }, cookie);

export async function created(w: DayWorld, body: Record<string, unknown>, cookie = w.owner) {
  return QueueScreenResult.parse(ok(await createOf(w, body, cookie), 201, 'create screen')).screen;
}

export const updateOf = (
  w: DayWorld,
  id: string,
  body: Record<string, unknown>,
  cookie = w.owner,
) => patch(w.world.app, `/queue/screens/${id}`, body, cookie);

export const pairOf = (w: DayWorld, id: string, code: string, cookie = w.owner) =>
  post(w.world.app, `/queue/screens/${id}/pair`, { code }, cookie);

export const revokeOf = (w: DayWorld, id: string, cookie = w.owner) =>
  post(w.world.app, `/queue/screens/${id}/revoke`, {}, cookie);

export const testOf = (w: DayWorld, id: string, cookie = w.desk.cookie) =>
  post(w.world.app, `/queue/screens/${id}/test`, {}, cookie);

/** A screen showing `memberIds`, paired with a new TV: the screen and its device token. */
export async function pairedScreen(
  w: DayWorld,
  name: string,
  show: Record<string, unknown>,
  userAgent?: string,
) {
  const screen = await created(w, { name, ...show });
  const tv = await tvCode(w.world.app, undefined, userAgent);
  const paired = QueueScreenResult.parse(
    ok(await pairOf(w, screen.id, tv.code), 200, 'pair'),
  ).screen;
  const state = await polled(w.world.app, tv.pollToken);
  if (state.status !== 'paired' || !state.deviceToken) throw new Error('not paired');
  return { screen: paired, token: state.deviceToken };
}

// The database, as the superuser.

const db = () => superuserDb(workerDatabaseName());

export function screenRow(id: string) {
  return db().select().from(queueScreen).where(eq(queueScreen.id, id));
}

export function pairingRows() {
  return db().select().from(screenPairing).orderBy(asc(screenPairing.createdAt));
}

/** The clinic's signals on screen channels, oldest first. */
export function screenSignals(tenantId: string) {
  return db()
    .select({ channel: realtimeOutbox.channel, payload: realtimeOutbox.payload })
    .from(realtimeOutbox)
    .where(and(eq(realtimeOutbox.tenantId, tenantId), like(realtimeOutbox.channel, 'screen:%')))
    .orderBy(asc(realtimeOutbox.id));
}

export const screenChannel = (tenantId: string, screenId: string) =>
  `screen:${tenantId}:${screenId}`;
