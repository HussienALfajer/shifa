// Spec A-07 criterion 57 (slice A-07-09): the photo of an expense's paper goes with the expense or
// later, while its session is not closed; one that is not there never blocks the expense; another
// takes its place and the first stays kept; the session's cashier and an approver in its branch
// attach and open it, each opening one audit row, and it is a 404 to anyone else.
import { SessionExpenseResult, SessionMovement } from '@shifa/contracts';
import { auditEvent, cashMovementPhoto } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { and, asc, eq, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { committed, png } from '../files/support.ts';
import {
  amounts,
  approveOf,
  countOf,
  errorOf,
  floats,
  get,
  type Member,
  mineOf,
  movementOf,
  opened,
  post,
  put,
  type SessionWorld,
  sessionOf,
  sessionSignals,
  sessionWorld,
} from './sessions-support.ts';

let garage: TestGarage;
let w: SessionWorld;
let sessionId: string;

beforeAll(async () => {
  garage = await startGarage();
  w = await sessionWorld(2026_12_96, { storage: garage.config });
  sessionId = (await opened(w, w.desk, floats('5000000', '0', '0'))).id;
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const db = () => superuserDb(workerDatabaseName());
const photoOf = async (m: Member) => {
  const file = { bytes: await png(), mime: 'image/png', purpose: 'expense_photo' as const };
  return (await committed(w.world.app, m.cookie, file)).fileId;
};
async function spend(extra: Record<string, unknown> = {}, id = sessionId, m = w.desk) {
  const body = { currency: 'SYP', amount: '1000', categoryId: w.categories.stationery, ...extra };
  const res = await movementOf(w, id, 'expenses', body, m.cookie);
  if (res.statusCode !== 201) throw new Error(`expense: ${String(res.statusCode)} ${res.body}`);
  return SessionExpenseResult.parse(res.json()).movement;
}
const putOf = (m: Member, id: string, fileId: string) =>
  put(w.world.app, `/billing/movements/${id}/photo`, { fileId }, m.cookie);
const linkOf = (m: Member, id: string) =>
  post(w.world.app, `/billing/movements/${id}/photo/link`, undefined, m.cookie);
const moved = (res: LightMyRequestResponse) => {
  if (res.statusCode !== 200) throw new Error(`photo: ${String(res.statusCode)} ${res.body}`);
  return SessionMovement.parse(res.json());
};
const refusal = (res: LightMyRequestResponse) => [res.statusCode, errorOf(res).code];
const audit = async (movementId: string) =>
  (
    await db()
      .select()
      .from(auditEvent)
      .where(
        and(eq(auditEvent.targetId, movementId), like(auditEvent.event, 'billing.expense_photo%')),
      )
      .orderBy(asc(auditEvent.at))
  ).map((r) => [r.event, r.actorId, r.data]);

describe('with the expense', () => {
  it('is kept beside the movement and shown in the session', async () => {
    const fileId = await photoOf(w.desk);
    const movement = await spend({ photoFileId: fileId });
    expect(movement.photo).toEqual({ fileId });
    const { movements } = await mineOf(w, w.desk.cookie);
    expect(movements.find((m) => m.id === movement.id)?.photo).toEqual({ fileId });
    expect(await audit(movement.id)).toEqual([
      ['billing.expense_photo_attached', w.desk.userId, { sessionId, fileId }],
    ]);
  });

  it('never blocks it: another’s photo, one used, or an attachment leaves it without', async () => {
    const used = await photoOf(w.desk);
    await spend({ photoFileId: used });
    const patientId = await chartId(w.world, w.clinic);
    const attachment = { bytes: await png(), mime: 'image/png', patientId };
    for (const fileId of [
      used,
      await photoOf(w.deskTwo),
      (await committed(w.world.app, w.desk.cookie, attachment)).fileId,
    ]) {
      const movement = await spend({ photoFileId: fileId });
      expect(movement.photo).toBeNull();
      expect(await audit(movement.id)).toEqual([]);
    }
  });
});

describe('later', () => {
  it('by its cashier, then an approver’s in its place; the first stays kept', async () => {
    const movement = await spend();
    const first = await photoOf(w.desk);
    const told = (await sessionSignals(w.clinic.clinicId)).length;
    const body = moved(await putOf(w.desk, movement.id, first));
    expect(body).toEqual({ ...movement, photo: { fileId: first } });
    expect(await sessionSignals(w.clinic.clinicId)).toHaveLength(told + 1);
    // Its answer was lost: the same again changes nothing.
    moved(await putOf(w.desk, movement.id, first));
    expect(await sessionSignals(w.clinic.clinicId)).toHaveLength(told + 1);
    const second = await photoOf(w.accountant);
    expect(moved(await putOf(w.accountant, movement.id, second)).photo).toEqual({ fileId: second });
    const rows = await db()
      .select()
      .from(cashMovementPhoto)
      .where(eq(cashMovementPhoto.movementId, movement.id));
    expect(rows.map((r) => r.fileId).sort()).toEqual([first, second].sort());
  });

  it('refuses a file not theirs and a movement that is no expense', async () => {
    const movement = await spend();
    const foreign = await photoOf(w.deskTwo);
    expect(refusal(await putOf(w.desk, movement.id, foreign))).toEqual([404, 'file_not_found']);
    const safe = { currency: 'SYP', amount: '100' };
    const res = await movementOf(w, sessionId, 'safe-deposits', safe, w.desk.cookie);
    expect(res.statusCode).toBe(201);
    const { movements } = await mineOf(w, w.desk.cookie);
    const deposit = movements.find((m) => m.kind === 'safe_deposit');
    expect(deposit?.photo).toBeNull();
    const refused = await putOf(w.desk, deposit?.id ?? '', await photoOf(w.desk));
    expect(refusal(refused)).toEqual([409, 'not_expense']);
  });

  it('until the session is closed', async () => {
    const { id } = await opened(w, w.deskTwo, floats('100000', '0', '0'));
    const movement = await spend({}, id, w.deskTwo);
    // Counted with a difference: it waits for approval, and still takes a photo.
    sessionOf(await countOf(w, id, amounts('1', '0', '0'), w.deskTwo.cookie));
    const photo = await photoOf(w.deskTwo);
    const state = (await mineOf(w, w.deskTwo.cookie)).session?.state;
    expect(state).toBe('awaiting_approval');
    moved(await putOf(w.deskTwo, movement.id, photo));
    sessionOf(await approveOf(w, id, w.accountant.cookie));
    const late = await photoOf(w.deskTwo);
    expect(refusal(await putOf(w.deskTwo, movement.id, late))).toEqual([409, 'session_closed']);
    expect((await linkOf(w.accountant, movement.id)).statusCode).toBe(200);
  });
});

describe('opening it', () => {
  it('by the cashier and an approver, one row each; a 404 to anyone else', async () => {
    const fileId = await photoOf(w.desk);
    const { id } = await spend({ photoFileId: fileId });
    for (const m of [w.desk, w.accountant]) {
      const res = await linkOf(m, id);
      expect(res.statusCode).toBe(200);
      const { url } = res.json<{ url: string }>();
      const file = await get(w.world.app, url, m.cookie);
      expect([file.statusCode, file.headers['content-type']]).toEqual([200, 'image/png']);
    }
    expect((await audit(id)).slice(1)).toEqual(
      [w.desk, w.accountant].map((m) => [
        'billing.expense_photo_opened',
        m.userId,
        { sessionId, fileId },
      ]),
    );
    for (const m of [w.deskTwo, w.deskOfSecond, w.doctor]) {
      expect(refusal(await linkOf(m, id))).toEqual([404, 'not_found']);
      expect(refusal(await putOf(m, id, fileId))).toEqual([404, 'not_found']);
    }
    expect((await linkOf({ ...w.desk, cookie: w.foreign.owner.cookie }, id)).statusCode).toBe(404);
    const bare = await spend();
    expect(refusal(await linkOf(w.desk, bare.id))).toEqual([404, 'not_found']);
  });
});
