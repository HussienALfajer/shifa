// Spec A-05 criteria 22, 25 (slice A-05-09 part 2; OD-179; the offline command table rows
// `register_patient` and `add_walk_in`): a chart registered offline is created with the clinic's
// next file number in upload order, the device's «م-0012» remapped when it differs; a repeat
// answers the same result and creates nothing. A probable duplicate (A-03's rules: the phone with a
// similar given name, or the full name with a near birth year) never refuses it: it is listed in
// `duplicateOf` (only charts the member may see) and stored as a flag for the owner, with one audit
// row `patient.duplicate_flagged` (ids only). A walk-in names its chart by id or by the command id
// of the member's own `register_patient` earlier in the outbox; one that did not apply, or another
// member's, answers `depends_on_failed`.
import { patientDuplicateFlag } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import {
  type ChartBody,
  chartInput,
  chartOf,
  patientAudit,
  registered,
} from '../patients/support.ts';
import { fieldOf } from '../patients/values-support.ts';
import {
  activeMember,
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  today,
} from '../queue/support.ts';
import { added as addedWalkIn, walkInBody, walkInOf } from '../queue/walk-in-support.ts';
import { cmd, deviceOf, one, provisionalToken, sameAs, sync } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
/** A doctor who also works the desk: "my patients only" limits what they see. */
let mixed: Member;
let device = '';
let mixedDevice = '';
let known: ChartBody;

beforeAll(async () => {
  w = await dayWorld(2026_12_93);
  doctor = await w.doctor();
  mixed = await activeMember(w.world, w.clinic, [
    { role: 'doctor', branchId: null },
    { role: 'receptionist', branchId: null },
  ]);
  w.cookies.add(mixed.cookie);
  known = await registered(w.world, w.owner);
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  mixedDevice = await deviceOf(w, mixed.cookie, 'استقبال-2');
  await moveTo(w, '09:00');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const flagsOf = (patientId: string) =>
  superuserDb(workerDatabaseName())
    .select()
    .from(patientDuplicateFlag)
    .where(eq(patientDuplicateFlag.patientId, patientId));

const register = (patient: Record<string, unknown>, provisionalFileNumber = 9000) =>
  cmd(w, 'register_patient', { patient, provisionalFileNumber });

const fileNumberOf = async (id: string) => {
  const res = await chartOf(w.world, w.owner, id);
  if (res.statusCode !== 200) throw new Error(`chart: ${String(res.statusCode)}`);
  return res.json<ChartBody>().fileNumber;
};

describe('register_patient', () => {
  it('creates the chart with the clinic’s next file number and remaps the device’s', async () => {
    const input = chartInput(w.world.phone());
    const r = await one(w, w.desk.cookie, device, register(input, 9001));
    expect(r.outcome).toBe('applied');
    const fileNumber = await fileNumberOf(input.id);
    expect(r.remaps).toEqual({ fileNumber: { from: 9001, to: fileNumber } });
    expect(r.duplicateOf).toEqual([]);
    // The device guessed the next number right: nothing to remap.
    const next = chartInput(w.world.phone());
    const same = await one(w, w.desk.cookie, device, register(next, fileNumber + 1));
    expect(same.outcome).toBe('applied');
    expect(same.remaps).toEqual({});
    expect(await fileNumberOf(next.id)).toBe(fileNumber + 1);
  });

  it('answers a repeat with the same result and creates nothing', async () => {
    const input = chartInput(w.world.phone());
    const c = register(input);
    const first = await one(w, w.desk.cookie, device, c);
    const again = await one(w, w.desk.cookie, device, c);
    expect(again.outcome).toBe('replayed');
    expect(sameAs(again)).toEqual(sameAs(first));
    expect(await fileNumberOf(input.id)).toBe(first.remaps.fileNumber?.to);
    const created = (await patientAudit(w.clinic)).filter(
      (row) => row.event === 'patient.created' && row.targetId === input.id,
    );
    expect(created).toHaveLength(1);
  });

  it('lists and flags a duplicate by phone and one by name, never refusing', async () => {
    const byPhone = chartInput(known.contactPhone, { givenName: known.givenName });
    const byName = chartInput(w.world.phone(), {
      givenName: known.givenName,
      fatherName: known.fatherName ?? undefined,
      familyName: known.familyName ?? undefined,
      birthDate: known.birthDate,
    });
    const results = await sync(w, w.desk.cookie, device, [register(byPhone), register(byName)]);
    for (const [i, input] of [byPhone, byName].entries()) {
      const r = results[i];
      expect(r?.outcome).toBe('applied');
      expect(r?.duplicateOf).toEqual([known.id]);
      const flags = await flagsOf(input.id);
      expect(flags.map((f) => f.candidateId)).toEqual([known.id]);
      expect(flags[0]?.commandId).toBe(r?.commandId);
      const rows = await patientAudit(w.clinic);
      const flagged = rows.filter(
        (row) => row.event === 'patient.duplicate_flagged' && row.targetId === input.id,
      );
      expect(flagged).toHaveLength(1);
      expect(flagged[0]?.data).toEqual({ candidateId: known.id });
      // A probable duplicate registered offline is no «registered anyway» (A-03-04's audit).
      const anyway = rows.filter(
        (row) => row.event === 'patient.duplicate_registered' && row.targetId === input.id,
      );
      expect(anyway).toHaveLength(0);
    }
  });
});

describe('add_walk_in', () => {
  const walkIn = (patientRef: string, provisionalTicketNumber: number) =>
    cmd(w, 'add_walk_in', {
      branchId: w.clinic.branchId,
      doctorMemberId: doctor.membershipId,
      typeId: w.typeId,
      patientRef,
      provisionalTicketNumber,
      provisionalToken: provisionalToken(DAY),
    });

  it('takes a chart registered earlier in the same upload by its command id', async () => {
    const input = chartInput(w.world.phone());
    const reg = register(input);
    const [made, added] = await sync(w, w.desk.cookie, device, [reg, walkIn(reg.commandId, 7)]);
    expect(made?.outcome).toBe('applied');
    expect(added?.outcome).toBe('applied');
    const card = cardOf(await today(w), doctor.membershipId);
    const entry = card.waiting.find((e) => e.patient.id === input.id);
    expect(entry).toBeDefined();
    expect(added?.remaps.ticketNumber).toEqual({ from: 7, to: entry?.ticketNumber });
    expect(added?.remaps.publicToken?.to).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('takes a chart by its id, and a ref of an earlier upload', async () => {
    const reg = register(chartInput(w.world.phone()));
    expect((await one(w, w.desk.cookie, device, reg)).outcome).toBe('applied');
    const later = await one(w, w.desk.cookie, device, walkIn(reg.commandId, 1));
    expect(later.outcome).toBe('applied');
    const byId = await one(w, w.desk.cookie, device, walkIn(known.id, 1));
    expect(byId.outcome).toBe('applied');
  });

  it('answers depends_on_failed for a registration that did not apply or is another member’s', async () => {
    // A chart id another chart holds: the registration is rejected, its walk-in too.
    const taken = register(chartInput(w.world.phone(), { id: known.id }));
    const [bad, after] = await sync(w, w.desk.cookie, device, [taken, walkIn(taken.commandId, 1)]);
    expect(bad?.outcome).toBe('rejected');
    expect(after?.outcome).toBe('rejected');
    expect(after?.rejected?.code).toBe('depends_on_failed');
    // Another member's registration is no ref of this member.
    const theirs = register(chartInput(w.world.phone()));
    expect((await one(w, mixed.cookie, mixedDevice, theirs)).outcome).toBe('applied');
    const mine = await one(w, w.desk.cookie, device, walkIn(theirs.commandId, 1));
    expect(mine.rejected?.code).toBe('depends_on_failed');
  });

  // Audit PAT-03: a field the clinic made required is on neither short form; the patient, their
  // walk-in and their money are never refused for it.
  it('is not refused for a required field of the clinic, offline and online', async () => {
    await fieldOf(w.world.app, w.owner, 'text', { required: true });
    const reg = register(chartInput(w.world.phone()));
    const results = await sync(w, w.desk.cookie, device, [reg, walkIn(reg.commandId, 9)]);
    expect(results.map((r) => r.outcome)).toEqual(['applied', 'applied']);
    addedWalkIn(await walkInOf(w, w.desk.cookie, walkInBody(w, doctor.membershipId)));
  });
});

describe('a duplicate the member may not see', () => {
  it('is flagged for the owner and not named to the member', async () => {
    await setMyPatientsOnly(w.world, w.clinic, true);
    const input = chartInput(known.contactPhone, { givenName: known.givenName });
    const r = await one(w, mixed.cookie, mixedDevice, register(input));
    expect(r.outcome).toBe('applied');
    expect(r.duplicateOf).toEqual([]);
    // Flagged against every candidate, the duplicate registered above on the same phone too.
    const flagged = (await flagsOf(input.id)).map((f) => f.candidateId);
    expect(flagged).toHaveLength(2);
    expect(flagged).toContain(known.id);
    await setMyPatientsOnly(w.world, w.clinic, false);
  });
});
