// Rows of the B-01 screen contract (slice B-01-02) beyond teeth-write.test.ts: records on areas, a
// treatment done on an earlier day, a bridge named by one of its units, a command sent before the
// one it follows was answered, a visit whose mouth is not the member's to read, a wrong date.
import { randomUUID } from 'node:crypto';
import { visit } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { addBranch, useMemberLink } from '../team/support.ts';
import { lockAwaited } from './support.ts';
import {
  add,
  ask,
  at,
  dentalAudit,
  dentalPack,
  dentist,
  draftOf,
  mouth,
  mouthOf,
  refusedAs,
  writeOf,
  written,
  wrote,
} from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2027_01_06);
  doctor = await dentist(w);
  await dentalPack(w, true);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('what is recorded', () => {
  it('a denture and a scaling on their areas; a plan done on an earlier day', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const onArea = (item: string, area: string, version: number, said = {}) => ({
      ...add(item, 0, version, said).sent,
      parts: [{ recordId: randomUUID(), area }],
    });
    const denture = onArea('denture', 'upper', 0, { detail: 'full' });
    const scaling = onArea('scaling', 'q3', 1, { status: 'done_here' });
    const result = await wrote(w, doctor.cookie, visitId, denture, scaling);
    expect(result.applied.map((a) => a.teeth)).toEqual([[0], [0]]);
    const again = onArea('denture', 'upper', 2, { detail: 'full' });
    expect(await refusedAs(w, doctor.cookie, visitId, again)).toEqual([
      'impossible',
      'already_recorded',
    ]);
    const crown = add('crown', 16, 0, { status: 'planned' });
    const day = { doneOn: '2026-11-20' };
    await wrote(w, doctor.cookie, visitId, crown.sent);
    await wrote(w, doctor.cookie, visitId, ask('mark_done', crown.recordId, 16, 1, day));
    const { records } = mouth(await mouthOf(w, doctor.cookie, patientId));
    expect(records.map((r) => [r.item, r.area, r.tooth, r.doneOn])).toEqual([
      ['denture', 'upper', null, null],
      ['scaling', 'q3', null, expect.any(String)],
      ['crown', null, 16, '2026-11-20'],
    ]);
  });

  it('a bridge that holds on nothing is refused; one of its units names it whole', async () => {
    const { visitId } = await draftOf(w, doctor);
    const cookie = doctor.cookie;
    const span = [24, 25, 26] as const;
    const gaps = span.map((tooth) => add('missing', tooth, 0));
    await wrote(w, cookie, visitId, ...gaps.map((g) => g.sent));
    const bridge = (roles: readonly string[], version: number) => ({
      ...add('bridge', 24, version, { status: 'planned' }).sent,
      groupId: randomUUID(),
      baseVersions: at([24, version], [25, 1], [26, version]),
      parts: span.map((tooth, i) => ({ recordId: randomUUID(), tooth, role: roles[i] })),
    });
    const none = bridge(['cantilever', 'pontic', 'cantilever'], 1);
    expect(await refusedAs(w, cookie, visitId, none)).toEqual(['impossible', 'no_abutment']);
    const undo = [24, 26].map((tooth, i) => ask('undo', gaps[i * 2]?.recordId ?? '', tooth, 1));
    await wrote(w, cookie, visitId, ...undo);
    const held = bridge(['abutment', 'pontic', 'abutment'], 2);
    await wrote(w, cookie, visitId, held);
    const unit = held.parts[2]?.recordId ?? '';
    const remove = {
      ...ask('remove', unit, 26, 3),
      baseVersions: at([24, 3], [25, 2], [26, 3]),
    };
    const { applied } = await wrote(w, cookie, visitId, remove);
    expect(applied[0]?.teeth.toSorted()).toEqual([24, 25, 26]);
  });

  it('a day no living person had is a wrong body', async () => {
    const { visitId } = await draftOf(w, doctor);
    const { sent: plain } = add('crown', 11, 0, { status: 'elsewhere' });
    for (const wrong of [
      { doneOn: '0000-02-01' },
      { doneOn: '0202-03-04' },
      { doneOn: '2026-02-30' },
      { deviceTime: '0000-01-01T00:00:00Z' },
    ]) {
      const sent = { ...plain, ...wrong };
      const res = await writeOf(w, doctor.cookie, visitId, [sent]);
      expect([res.statusCode, errorOf(res).code]).toEqual([400, 'validation_failed']);
    }
  });
});

describe('two at once', () => {
  it('one sent while the one it follows is still being written waits for it', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const first = add('caries', 46, 0, { surfaces: ['O'] });
    const next = {
      ...ask('change', first.recordId, 46, 0, { surfaces: ['O', 'M'] }),
      after: [first.sent.commandId],
    };
    // The chart is held until both are on their way.
    const sent = await superuserDb(workerDatabaseName()).transaction(async (tx) => {
      await tx.select().from(visit).where(eq(visit.id, visitId)).for('update');
      const one = writeOf(w, doctor.cookie, visitId, [first.sent]);
      await lockAwaited();
      const two = writeOf(w, doctor.cookie, visitId, [next]);
      await lockAwaited(2);
      return { one, two };
    });
    expect(written(await sent.one).refused).toEqual([]);
    expect(written(await sent.two).refused).toEqual([]);
    const { records } = mouth(await mouthOf(w, doctor.cookie, patientId));
    expect(records).toMatchObject([{ surfaces: ['O', 'M'], version: 2 }]);
  });
});

describe('an answer of refusals only', () => {
  it('is a read of the chart: it says which teeth stand, and that an area is taken', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const views = async () =>
      (await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed')).filter(
        (r) => r.targetId === patientId,
      ).length;
    await wrote(w, doctor.cookie, visitId, add('watch', 11, 0).sent);
    expect(await views()).toBe(0);
    await refusedAs(w, doctor.cookie, visitId, add('watch', 12, 5).sent);
    expect(await views()).toBe(1);
  });
});

describe('«مرضاي فقط» for one who assists here and is a doctor in another branch', () => {
  it('the mouth is neither read nor written on, where the chart is not theirs to see', async () => {
    const { app } = w.world;
    const second = await addBranch(w.clinic.clinicId, 'فرع اعزاز');
    const body = {
      name: 'موظف تجريبي',
      phone: w.world.phone(),
      roles: [
        { role: 'assistant', branchId: w.clinic.branchId },
        { role: 'doctor', branchId: second },
      ],
      permissions: [{ key: 'dental.chart.assist', granted: true }],
    };
    const made = await post(app, '/team/members', body, w.owner);
    expect(made.statusCode, made.body).toBe(201);
    const cookie = await useMemberLink(app, made.json<{ link: { url: string } }>().link.url);
    w.cookies.add(cookie);
    const here = { tenantId: w.clinic.clinicId, branchId: w.clinic.branchId };
    expect((await post(app, '/me/switch', here, cookie)).statusCode).toBe(200);
    const { visitId, patientId } = await draftOf(w, doctor);
    const answers = async () => [
      (await mouthOf(w, cookie, patientId)).statusCode,
      (await writeOf(w, cookie, visitId, [add('watch', 11, 7).sent])).statusCode,
    ];
    expect(await answers()).toEqual([200, 200]);
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      expect(await answers()).toEqual([404, 404]);
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
  });
});
