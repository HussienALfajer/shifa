// Helpers for the A-05-04 call tests: «التالي», its undo, recall, a patient called by hand, back to
// waiting, reopen, the delay, the room for the day and «دوري», and the clinic's call rows read as
// the superuser.
import {
  QueueCallResult,
  QueueCardResult,
  QueueDelayResult,
  QueueMine,
  QueueRecallResult,
} from '@shifa/contracts';
import { queueCall, queueDelay } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { put } from '../scheduling/support.ts';
import { command, type DayWorld, get, post } from './support.ts';

const body = (w: DayWorld, extra: Record<string, unknown>) => command(w.clock, extra);

export const nextOf = (
  w: DayWorld,
  cookie: string,
  queueId: string,
  extra: Record<string, unknown> = {},
  payload: Record<string, unknown> = body(w, extra),
) => post(w.world.app, `/queue/${queueId}/next`, payload, cookie);

export const undoOf = (w: DayWorld, cookie: string, callId: string) =>
  post(w.world.app, `/queue/calls/${callId}/undo`, body(w, {}), cookie);

export const recallOf = (w: DayWorld, cookie: string, queueId: string) =>
  post(w.world.app, `/queue/${queueId}/recall`, body(w, {}), cookie);

export const callEntryOf = (w: DayWorld, cookie: string, id: string, expectVersion: number) =>
  post(w.world.app, `/queue/entries/${id}/call`, body(w, { expectVersion }), cookie);

export const backOf = (w: DayWorld, cookie: string, id: string) =>
  post(w.world.app, `/queue/entries/${id}/back-to-waiting`, body(w, {}), cookie);

export const reopenOf = (w: DayWorld, cookie: string, id: string) =>
  post(w.world.app, `/queue/entries/${id}/reopen`, body(w, {}), cookie);

export const delayOf = (
  w: DayWorld,
  cookie: string,
  queueId: string,
  extra: Record<string, unknown>,
) => put(w.world.app, `/queue/${queueId}/delay`, body(w, extra), cookie);

export const clearDelayOf = (w: DayWorld, cookie: string, queueId: string) =>
  w.world.app.app.inject({
    method: 'DELETE',
    url: `/queue/${queueId}/delay`,
    headers: { cookie },
    payload: body(w, {}),
  });

export const roomOf = (w: DayWorld, cookie: string, queueId: string, roomId: string | null) =>
  put(w.world.app, `/queue/${queueId}/room`, body(w, { roomId }), cookie);

export const mineOf = (w: DayWorld, cookie: string, branchId?: string) =>
  get(w.world.app, branchId ? `/queue/mine?branchId=${branchId}` : '/queue/mine', cookie);

const ok = (res: LightMyRequestResponse, what: string): unknown => {
  if (res.statusCode !== 200) throw new Error(`${what}: ${String(res.statusCode)} ${res.body}`);
  return res.json<unknown>();
};

/** A call's answer (200 expected), checked against its contract. */
export const called = (res: LightMyRequestResponse) => QueueCallResult.parse(ok(res, 'call'));
export const recalled = (res: LightMyRequestResponse) => QueueRecallResult.parse(ok(res, 'recall'));
export const carded = (res: LightMyRequestResponse) => QueueCardResult.parse(ok(res, 'card'));
export const delayed = (res: LightMyRequestResponse) => QueueDelayResult.parse(ok(res, 'delay'));
export const mine = (res: LightMyRequestResponse) => QueueMine.parse(ok(res, 'mine'));

const db = () => superuserDb(workerDatabaseName());

/** An occurrence's calls, oldest first. */
export function callsOf(queueId: string) {
  return db()
    .select()
    .from(queueCall)
    .where(eq(queueCall.queueId, queueId))
    .orderBy(asc(queueCall.at));
}

/** An occurrence's delay rows, oldest first. */
export function delaysOf(queueId: string) {
  return db()
    .select()
    .from(queueDelay)
    .where(eq(queueDelay.queueId, queueId))
    .orderBy(asc(queueDelay.at));
}
