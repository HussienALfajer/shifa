// Spec A-08 criterion 56 past midnight (audit PAT-06): a paper printed one day and cancelled on another
// is still out there, so it stands first in reception's list until someone marks it «استُردّت»,
// whatever day it was issued; printing it stays with today's papers (OD-261).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { memberWith } from '../appointments/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { addBranch } from '../team/support.ts';
import { cancelRaw, freeLine, issuedOf, refused, visitFor } from './prescriptions-support.ts';
import {
  fileRaw,
  moveDocument,
  printOf,
  printRaw,
  recovered,
  recoverRaw,
  todaysPapers,
} from './prints-support.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let w: DayWorld;
let doctor: Member;
/** Reception with the print switch on, who reads no record. */
let desk: { cookie: string };

beforeAll(async () => {
  w = await dayWorld(2027_04_02);
  doctor = await w.doctor();
  desk = await memberWith(w.world, w.clinic, 'receptionist', [
    { key: 'clinical.documents.print', granted: true },
  ]);
  w.cookies.add(desk.cookie);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const ago = (ms: number) => new Date(w.clock.now().getTime() - ms);
async function paper() {
  const visit = await visitFor(w, doctor);
  return issuedOf(w, doctor.cookie, visit.visitId, [freeLine('شراب محلي')]);
}
/** Issued and printed two days ago, cancelled now unless `keep`. */
async function old({ print = true, cancel = true } = {}) {
  const { id } = await paper();
  if (print) await printOf(w, desk.cookie, id);
  if (cancel) await cancelRaw(w, doctor.cookie, id);
  await moveDocument(id, { issuedAt: ago(2 * DAY) });
  return id;
}
const listedIds = async () => (await todaysPapers(w, desk.cookie)).items.map((i) => i.id);

describe('a paper of another day, cancelled after it was printed', () => {
  it('comes first to the desk, which marks it back once and then sees it no more', async () => {
    const today = await paper();
    const id = await old();
    const { items, counts } = await todaysPapers(w, desk.cookie);
    expect(items[0]).toMatchObject({ id, cancelledAfterPrint: true, recoveredAt: null });
    expect(items.map((i) => i.id)).toContain(today.id);
    expect(counts.cancelled).toBe(1);
    // Taking it back is all the desk does with it (OD-261).
    for (const ask of [printRaw, fileRaw]) {
      expect((await ask(w, desk.cookie, id)).statusCode).toBe(404);
    }
    const commandId = '0193a4c2-7d1e-7a00-8000-0000000a0801';
    const back = recovered(await recoverRaw(w, desk.cookie, id, commandId));
    expect(back.recoveredAt).toBe(w.clock.now().toISOString());
    expect(await listedIds()).not.toContain(id);
    // A lost answer: the same command again.
    expect(recovered(await recoverRaw(w, desk.cookie, id, commandId))).toEqual(back);
  });

  it('only when a paper is out, for 30 days since the cancel, in its own branch', async () => {
    const never = await old({ print: false });
    const valid = await old({ cancel: false });
    const late = await old();
    await moveDocument(late, { issuedAt: ago(40 * DAY), cancelledAt: ago(30 * DAY + HOUR) });
    const elsewhere = await old();
    await moveDocument(elsewhere, { branchId: await addBranch(w.clinic.clinicId, 'فرع بعيد') });
    const ids = await listedIds();
    for (const id of [never, valid, late, elsewhere]) {
      expect(ids).not.toContain(id);
      const refusal = refused(await recoverRaw(w, desk.cookie, id));
      expect([refusal.status, refusal.code]).toEqual([404, 'not_found']);
    }
  });
});
