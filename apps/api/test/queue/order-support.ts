// Helpers for the A-05-03 order tests: «طارئ», the moves, the settings routes, and the queue's
// setting rows read as the superuser.
import { QueueCard } from '@shifa/contracts';
import { queueOccurrence, queueSetting } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { patch } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import { command, type DayWorld, get, post } from './support.ts';

export const emergencyOf = (
  w: DayWorld,
  cookie: string,
  id: string,
  reason: string,
  body: Record<string, unknown> = command(w.clock, { reason }),
) => post(w.world.app, `/queue/entries/${id}/emergency`, body, cookie);

export const moveOf = (
  w: DayWorld,
  cookie: string,
  id: string,
  extra: Record<string, unknown>,
  body: Record<string, unknown> = command(w.clock, extra),
) => post(w.world.app, `/queue/entries/${id}/move`, body, cookie);

/** The waiting's appointment ids in the card's order. */
export const order = (card: { waiting: readonly { appointmentId: string }[] }) =>
  card.waiting.map((e) => e.appointmentId);

/** The fresh card a 409 `stale` carries. */
export function staleCard(res: LightMyRequestResponse) {
  const error = res.json<{ error: { code: string; card?: unknown } }>().error;
  return { code: error.code, card: QueueCard.parse(error.card) };
}

export const settingsOf = (app: TestApp, cookie: string, branchId: string) =>
  get(app, `/queue/settings?branchId=${branchId}`, cookie);

export const saveDoctor = (
  app: TestApp,
  cookie: string,
  branchId: string,
  memberId: string,
  body: Record<string, unknown>,
) => patch(app, `/queue/settings/doctors/${memberId}?branchId=${branchId}`, body, cookie);

export const saveBranch = (
  app: TestApp,
  cookie: string,
  branchId: string,
  body: Record<string, unknown>,
) => patch(app, `/queue/settings/branch/${branchId}`, body, cookie);

const db = () => superuserDb(workerDatabaseName());

/** The clinic's queue setting rows. */
export function settingRows(tenantId: string) {
  return db().select().from(queueSetting).where(eq(queueSetting.tenantId, tenantId));
}

/** An occurrence's row. */
export async function occurrenceRow(queueId: string) {
  const [row] = await db().select().from(queueOccurrence).where(eq(queueOccurrence.id, queueId));
  return row;
}
