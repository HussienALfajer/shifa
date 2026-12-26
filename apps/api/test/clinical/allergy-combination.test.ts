// Spec A-08 criterion 14 (audit PAT-01, third look): the server compares a clinic's own combination
// drug by every substance in it, not by the one group the clinic filed it under. The same table is
// asked of the device (web-shell, a08-device-combination).
import { DRUGS_2026_1, PUBLISHED_ALLERGENS } from '@shifa/clinical-templates';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { enableList } from './diagnoses-support.ts';
import { addOf, drugBody, drugged } from './drugs-support.ts';
import { addItemOf, item } from './history-support.ts';
import { draftOf, line, visitFor } from './prescriptions-support.ts';

const DRUGS = [
  ['Lansoprazole + Amoxicillin + Clarithromycin', 'proton-pump-inhibitors'],
  ['Aspirin + Clopidogrel', 'antiplatelets'],
  ['Ibuprofen + Paracetamol', 'paracetamol'],
  ['Betamethasone + Gentamicin', 'topical-steroids'],
  // No listed medicine is named after neomycin.
  ['Betamethasone + Neomycin', 'topical-steroids'],
] as const;

let w: DayWorld;
let doctor: Member;
const own: string[] = [];

beforeAll(async () => {
  w = await dayWorld(2027_03_12, {
    clinicalContent: {
      ...PUBLISHED_CONTENT,
      drugs: [DRUGS_2026_1],
      allergens: PUBLISHED_ALLERGENS,
    },
  });
  doctor = await w.doctor();
  await enableList('drugs', '2026.1');
  await enableList('allergens', '2026.1');
  for (const [name, group] of DRUGS)
    own.push(drugged(await addOf(w, doctor.cookie, drugBody(name, { group }))).drug.id);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('a clinic’s own combination on the server', () => {
  it.each([
    ['بنسلين', ['match', 'clear', 'clear', 'clear']],
    ['ماكروليدات', ['match', 'clear', 'clear', 'clear']],
    ['ساليسيلات', ['clear', 'match', 'related', 'clear']],
    ['Ibuprofen', ['clear', 'related', 'match', 'clear']],
    ['Naproxen', ['clear', 'related', 'related', 'clear']],
    ['أمينوغليكوزيدات', ['clear', 'clear', 'clear', 'match']],
  ])('%s', async (agent, wanted) => {
    const { visitId, patientId } = await visitFor(w, doctor);
    item(await addItemOf(w, doctor.cookie, patientId, { type: 'allergy', flagged: false, agent }));
    const lines = own.map((id) => line('', { drug: { source: 'clinic', id } }));
    const draft = await draftOf(w, doctor.cookie, visitId, lines);
    expect(draft.lines.map((l) => l.safety.state)).toEqual([...wanted, 'unchecked']);
    expect(draft.lines.at(-1)?.safety.cause).toBe('no_group');
  });
});
