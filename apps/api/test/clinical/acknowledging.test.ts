// Spec A-08 criteria 13, 14 (slice A-08-06, part 3): a reason answers the allergies the doctor read. One
// recorded, corrected or ended between the reading and the press moves no version of the draft, so
// the request names what was on the screen, and the server refuses a reason given for anything else.
import { DRUGS_2026_1, PUBLISHED_ALLERGENS } from '@shifa/clinical-templates';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { enableList } from './diagnoses-support.ts';
import { addItemOf, changeItemOf, endItemOf, item, todayOf } from './history-support.ts';
import {
  AMOXICILLIN,
  acknowledged,
  acknowledgeRaw,
  draftOf,
  issued,
  issueRaw,
  line,
  lineRows,
  refused,
  seenOf,
  visitFor,
} from './prescriptions-support.ts';
import { clinicalAudit } from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2027_03_24, {
    clinicalContent: {
      ...PUBLISHED_CONTENT,
      drugs: [DRUGS_2026_1],
      allergens: PUBLISHED_ALLERGENS,
    },
  });
  await enableList('drugs', '2026.1');
  await enableList('allergens', '2026.1');
  doctor = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const reason = 'سبب تجريبي';
const allergyTo = (patientId: string, agent: string) =>
  addItemOf(w, doctor.cookie, patientId, { type: 'allergy', flagged: false, agent }).then(item);

/** A draft of amoxicillin on a chart allergic to `agent`, as the doctor read it. */
async function read(agent: string) {
  const { visitId, patientId } = await visitFor(w, doctor);
  const held = await allergyTo(patientId, agent);
  const lines = [line(AMOXICILLIN)];
  const { id, version } = await draftOf(w, doctor.cookie, visitId, lines);
  const lineId = lines[0]?.id ?? '';
  const seen = await seenOf(w, doctor.cookie, id, lineId);
  const answer = () =>
    acknowledgeRaw(w, doctor.cookie, id, lineId, { expectVersion: version, reason, seen });
  return { id, version, lineId, patientId, held, seen, answer };
}

const notGiven = async (id: string) => {
  const [row] = await lineRows(id);
  expect([row?.ackReason, row?.ackState]).toEqual([null, null]);
  const events = await clinicalAudit(w.clinic.clinicId, 'clinical.allergy_acknowledged');
  expect(events.filter((e) => e.targetId === id)).toEqual([]);
};

it('is kept when the check still says what was read, and the draft is issued', async () => {
  const { id, answer, seen, held } = await read('البنسلين');
  expect(seen).toEqual({
    state: 'match',
    allergies: [{ historyItemId: held.id, revision: 0 }],
  });
  const { version } = acknowledged(await answer());
  expect(issued(await issueRaw(w, doctor.cookie, id, version)).state).toBe('issued');
});

it('is refused with the draft as it is now when the allergy was corrected since', async () => {
  const { id, version, held, seen, answer } = await read('السيفالوسبورينات');
  expect(seen.state).toBe('related');
  const next = { flagged: false, agent: 'البنسلين', reaction: 'صدمة', expectVersion: 1 };
  item(await changeItemOf(w, doctor.cookie, held.id, next));
  const { status, code, prescription } = refused(await answer());
  expect([status, code, prescription?.version]).toEqual([409, 'stale', version]);
  expect(prescription?.lines[0]?.safety).toMatchObject({
    state: 'match',
    allergies: [{ historyItemId: held.id, agent: 'البنسلين', reaction: 'صدمة', revision: 1 }],
    acknowledgement: null,
  });
  await notGiven(id);
});

it('is refused when only the reaction changed: the same state, another wording', async () => {
  const { id, held, answer } = await read('البنسلين');
  const next = { flagged: false, agent: 'البنسلين', reaction: 'صدمة', expectVersion: 1 };
  item(await changeItemOf(w, doctor.cookie, held.id, next));
  expect(refused(await answer()).code).toBe('stale');
  await notGiven(id);
});

it('is refused when another allergy it meets was recorded since, or one of two ended', async () => {
  const { id, lineId, version, patientId, answer } = await read('البنسلين');
  const second = await allergyTo(patientId, 'الأموكسيسيلين');
  expect(refused(await answer()).code).toBe('stale');
  await notGiven(id);

  const both = await seenOf(w, doctor.cookie, id, lineId);
  expect(both.allergies).toHaveLength(2);
  const on = todayOf(w);
  await endItemOf(w, doctor.cookie, second.id, { expectVersion: 1, on, reason: 'نُفيت' });
  const late = { expectVersion: version, reason, seen: both };
  expect(refused(await acknowledgeRaw(w, doctor.cookie, id, lineId, late)).code).toBe('stale');
  await notGiven(id);
  // Read again, it is given.
  acknowledged(await answer());
});

it('without what was read, the request is no request', async () => {
  const { id, lineId, version } = await read('البنسلين');
  const bare = { expectVersion: version, reason, seen: undefined };
  const { status, code } = refused(await acknowledgeRaw(w, doctor.cookie, id, lineId, bare));
  expect([status, code]).toEqual([400, 'validation_failed']);
});
