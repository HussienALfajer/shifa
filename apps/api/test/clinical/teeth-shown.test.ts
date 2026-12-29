// Spec B-01a criteria 1, 2, Permissions and the lapsed entitlement (slice B-01-05): what the visit
// and the chart say of the dental chart before it is read, which decides whether «الأسنان» stands
// beside the note and how it opens. Telling it reads no mouth and writes no `dental.chart_viewed`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { summary, summaryOf } from './history-support.ts';
import { signOf } from './signing-support.ts';
import { visited, visitOf } from './support.ts';
import {
  add,
  chartAssistant,
  dentalAudit,
  dentalPack,
  dentist,
  draftOf,
  wrote,
} from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2027_01_04);
  doctor = await dentist(w);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const ofVisit = async (cookie: string, id: string) => visited(await visitOf(w, cookie, id)).teeth;
const ofChart = async (cookie: string, id: string) => summary(await summaryOf(w, cookie, id)).teeth;

describe('«الأسنان» beside the note', () => {
  it('is said of no visit nor chart of a clinic that never had the dental chart', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    expect([
      await ofVisit(doctor.cookie, visitId),
      await ofChart(doctor.cookie, patientId),
    ]).toEqual([null, null]);
  });

  it('is recorded in by the visit’s dentist and their assistant, and read by the rest', async () => {
    await dentalPack(w, true);
    const { visitId, patientId } = await draftOf(w, doctor);
    const helper = await chartAssistant(w);
    const colleague = await dentist(w);
    const heart = await w.doctor();
    const said = await Promise.all(
      [doctor, helper, colleague, heart].map(({ cookie }) => ofVisit(cookie, visitId)),
    );
    expect(said).toEqual(['record', 'record', 'read', 'read']);
    expect(await ofChart(doctor.cookie, patientId)).toBe('read');
    // The visit of a doctor of another specialty shows the mouth, and nobody records in it.
    const other = await draftOf(w, heart);
    expect(await ofVisit(heart.cookie, other.visitId)).toBe('read');
    expect(await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed')).toEqual([]);
  });

  it('is read only once the visit is signed', async () => {
    const { visitId } = await draftOf(w, doctor);
    const { visit } = await wrote(w, doctor.cookie, visitId, add('crown', 16).sent);
    await signOf(w, doctor.cookie, visitId, visit.version);
    expect(await ofVisit(doctor.cookie, visitId)).toBe('read');
  });

  it('stays to be read where the clinic holds the chart no more, if it recorded on it', async () => {
    const kept = await draftOf(w, doctor);
    await wrote(w, doctor.cookie, kept.visitId, add('crown', 16).sent);
    const bare = await draftOf(w, doctor);
    await dentalPack(w, false);
    try {
      expect(await ofVisit(doctor.cookie, kept.visitId)).toBe('off');
      expect(await ofChart(doctor.cookie, kept.patientId)).toBe('off');
      expect(await ofVisit(doctor.cookie, bare.visitId)).toBeNull();
    } finally {
      await dentalPack(w, true);
    }
  });
});
