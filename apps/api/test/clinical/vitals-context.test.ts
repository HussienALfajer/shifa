// Spec A-07 criteria 9, 28, 45 (slice A-07-03): what the vitals dialog opens with: the ranges, the
// limits and the chart's last five sets, over its visits and every branch; one read row on the
// chart; a merged chart's sets on the kept one, also for a set kept offline that names the old one.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { patch } from '../scheduling/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import { clinicalAudit, openOf, visited } from './support.ts';
import { contextOf, contextual, recorded, recordOf } from './vitals-support.ts';

let w: DayWorld;
let doctor: Member;
let assistant: Member;
let elsewhere: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_78);
  doctor = await w.doctor();
  assistant = await w.member('assistant');
  const branchId = await addBranch(w.clinic.clinicId, 'فرع بعيد');
  elsewhere = await activeMember(w.world, w.clinic, [{ role: 'assistant', branchId }]);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

/** A visit without an appointment, of `patientId` or a new adult chart. */
async function direct(patientId?: string) {
  const id = patientId ?? (await chartId(w.world, w.clinic));
  const visit = visited(
    await openOf(w, doctor.cookie, {
      patientId: id,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
  return { patientId: id, visitId: visit.id };
}

const pulses = (body: ReturnType<typeof contextual>) => body.previous.map((p) => p.values.pulse);

describe('the dialog’s context (criterion 45)', () => {
  it('answers the ranges, the limits and the last five sets over the chart’s visits', async () => {
    const { visitId, patientId } = await direct();
    const later = await direct(patientId);
    for (const [i, pulse] of ['61', '62', '63', '64', '65', '66'].entries()) {
      w.clock.advanceBy(1000);
      const target = i % 2 === 0 ? visitId : later.visitId;
      recorded(
        await recordOf(w, assistant.cookie, { visitId: target, patientId, values: { pulse } }),
      );
    }
    const viewed = async () =>
      (await clinicalAudit(w.clinic.clinicId, 'clinical.chart_viewed')).filter(
        (r) => r.targetId === patientId,
      );
    const body = contextual(await contextOf(w, assistant.cookie, patientId));
    expect(body.ageBand).toBe('adult');
    expect(pulses(body)).toEqual(['66', '65', '64', '63', '62']);
    expect(body.ranges.find((r) => r.vital === 'systolic')).toEqual({
      vital: 'systolic',
      low: '90',
      high: '139',
      source: 'platform',
    });
    expect(body.limits).toHaveLength(7);
    expect(body.limits[3]).toEqual({ vital: 'temperature', min: '25.0', max: '45.0', scale: 1 });
    const rows = await viewed();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorId: assistant.userId });
    expect(rows[0]?.data).toMatchObject({ part: 'vitals', roles: ['assistant'] });
    // The chart is the clinic's: vitals are taken in any branch with its last values in sight.
    const away = contextual(await contextOf(w, elsewhere.cookie, patientId));
    expect(away.previous).toHaveLength(5);
    expect((await viewed()).at(-1)?.actorId).toBe(elsewhere.userId);
    // Through a visit of another chart: unknown, and no read row.
    const foreign = await direct();
    expect((await contextOf(w, assistant.cookie, patientId, foreign.visitId)).statusCode).toBe(404);
    expect(await viewed()).toHaveLength(2);
  });

  it('follows a chart merged twice, and so does a set that names the old one', async () => {
    const kept = await chartId(w.world, w.clinic);
    const { visitId, patientId } = await direct();
    await merged(w.world, w.owner, kept, patientId);
    const record = (pulse: string) =>
      recordOf(w, assistant.cookie, { visitId, patientId, values: { pulse } });
    expect(recorded(await record('70')).visitId).toBe(visitId);
    const last = await chartId(w.world, w.clinic);
    await merged(w.world, w.owner, last, kept);
    w.clock.advanceBy(1000);
    expect(recorded(await record('71')).visitId).toBe(visitId);
    expect(pulses(contextual(await contextOf(w, assistant.cookie, last)))).toEqual(['71', '70']);
    const old = await contextOf(w, assistant.cookie, patientId, visitId);
    expect(pulses(contextual(old))).toEqual(['71', '70']);
  });

  it('shows an owner who is also a doctor every chart', async () => {
    const patientId = await chartId(w.world, w.clinic);
    const roles = await patch(
      w.world.app,
      `/team/members/${w.clinic.ownerMembershipId}`,
      {
        roles: [
          { role: 'owner', branchId: null },
          { role: 'doctor', branchId: null },
        ],
      },
      w.owner,
    );
    expect(roles.statusCode, roles.body).toBe(200);
    await setMyPatientsOnly(w.world, w.clinic, true);
    expect(contextual(await contextOf(w, w.owner, patientId)).previous).toEqual([]);
  });
});
