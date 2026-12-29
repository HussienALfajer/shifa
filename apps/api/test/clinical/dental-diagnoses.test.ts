// Spec B-01a criterion 17 (slice B-01-03; OD-17): the tooth card's list of diagnoses reaches a
// dentist only while a reviewed version is live; words are typed meanwhile; what was picked keeps
// its words whatever becomes of the list.
import { randomUUID } from 'node:crypto';
import { DENTAL_DIAGNOSES_2026_1, type DentalDiagnosisList } from '@shifa/clinical-templates';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { enableList, hideList } from './diagnoses-support.ts';
import {
  ask,
  chartAssistant,
  dentalPack,
  dentist,
  draftOf,
  eventRows,
  mouth,
  mouthOf,
  refusedAs,
  writeOf,
  wrote,
} from './teeth-support.ts';

const NECROSIS = 'pulp:pulp-necrosis';
/** A later version that calls it something else. */
const NEXT: DentalDiagnosisList = {
  version: '2027.1',
  items: DENTAL_DIAGNOSES_2026_1.items.map((i) =>
    i.id === NECROSIS ? { ...i, nameAr: 'موت اللب' } : i,
  ),
};

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2028_03_03, {
    clinicalContent: { ...PUBLISHED_CONTENT, dentalDiagnoses: [DENTAL_DIAGNOSES_2026_1, NEXT] },
  });
  doctor = await dentist(w);
  await dentalPack(w, true);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const listIn = async (visitId: string, patientId: string, cookie = doctor.cookie) =>
  mouth(await mouthOf(w, cookie, patientId, visitId)).diagnosisList;
const pick = (tooth: number, listVersion: string, version = 0, diagnosisCode = NECROSIS) =>
  ask('diagnosis', randomUUID(), tooth, version, { tooth, diagnosisCode, listVersion });

it('hidden, it is offered nowhere, a code is refused, and words are typed', async () => {
  const { visitId, patientId } = await draftOf(w, doctor);
  expect(await listIn(visitId, patientId)).toBeNull();
  expect(await refusedAs(w, doctor.cookie, visitId, pick(16, '2026.1'))).toEqual([
    'unknown_diagnosis',
    null,
  ]);
  const typed = { tooth: 16, diagnosisKind: 'pulp', text: 'تموّت اللب' };
  await wrote(w, doctor.cookie, visitId, ask('diagnosis', randomUUID(), 16, 0, typed));
  const body = mouth(await mouthOf(w, doctor.cookie, patientId, visitId));
  expect(body.diagnoses).toMatchObject([{ code: null, listVersion: null, text: 'تموّت اللب' }]);
});

it('live, the dentist who records has it, and what is picked is kept with its words', async () => {
  await enableList('dental_diagnoses', '2026.1');
  const { visitId, patientId } = await draftOf(w, doctor);
  const list = await listIn(visitId, patientId);
  expect(list?.version).toBe('2026.1');
  expect(list?.items).toHaveLength(DENTAL_DIAGNOSES_2026_1.items.length);
  expect(list?.items).toContainEqual({
    code: NECROSIS,
    kind: 'pulp',
    nameAr: 'تموّت اللب',
    nameEn: 'Pulp necrosis',
  });
  // Neither the assistant nor a read outside a visit.
  const helper = await chartAssistant(w);
  expect(await listIn(visitId, patientId, helper.cookie)).toBeNull();
  expect(mouth(await mouthOf(w, doctor.cookie, patientId)).diagnosisList).toBeNull();

  await wrote(w, doctor.cookie, visitId, pick(16, '2026.1'));
  const [event] = await eventRows(visitId);
  expect(event).toMatchObject({
    diagnosisKind: 'pulp',
    text: 'تموّت اللب',
    diagnosisCode: NECROSIS,
    diagnosisListVersion: '2026.1',
  });
  // Neither the code nor the words of the next version make it another diagnosis.
  await enableList('dental_diagnoses', '2027.1');
  expect(await refusedAs(w, doctor.cookie, visitId, pick(16, '2027.1', 1))).toEqual([
    'impossible',
    'already_recorded',
  ]);
  const body = mouth(await mouthOf(w, doctor.cookie, patientId, visitId));
  expect(body.diagnosisList?.version).toBe('2027.1');
  expect(body.diagnoses.map((d) => d.text)).toEqual(['تموّت اللب']);
});

it('hidden again, what was picked offline before it is still taken; no other code is', async () => {
  await hideList('dental_diagnoses', '2027.1');
  const { visitId, patientId } = await draftOf(w, doctor);
  expect(await listIn(visitId, patientId)).toBeNull();
  await wrote(w, doctor.cookie, visitId, pick(26, '2026.1'));
  for (const sent of [pick(36, '2099.1'), pick(36, '2026.1', 0, 'pulp:invented')]) {
    expect(await refusedAs(w, doctor.cookie, visitId, sent)).toEqual(['unknown_diagnosis', null]);
  }
});

it('a diagnosis is typed or picked, never both nor half', async () => {
  const { visitId } = await draftOf(w, doctor);
  const picked = pick(16, '2026.1');
  for (const wrong of [
    { ...picked, listVersion: undefined },
    { ...picked, text: 'سر' },
    { ...picked, diagnosisKind: 'pulp' },
    { ...picked, diagnosisCode: undefined },
    { ...picked, diagnosisCode: 'سر' },
    ask('settle', randomUUID(), 16, 0, { tooth: 16 }),
  ]) {
    const res = await writeOf(w, doctor.cookie, visitId, [wrong]);
    expect([res.statusCode, errorOf(res).code]).toEqual([400, 'validation_failed']);
    expect(res.body).not.toMatch(/سر/);
  }
});
