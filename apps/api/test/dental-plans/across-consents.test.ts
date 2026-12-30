// What the audit of B-02 found where consents meet plans, work and the chart (spec B-02c criteria 1, 8, 12
// and 14): a treatment is listed once, whatever plans and choices name it; a consent names the work it is
// for; the chart says what was done without one; and a guardian's rule follows a corrected birth date.
import { service } from '@shifa/db';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { mouth, mouthOf } from '../clinical/teeth-support.ts';
import { DAY } from '../queue/support.ts';
import { atWork, type ChargeWorld, chargeWorld, itemOf, WEEK } from './charge-support.ts';
import { consentsOf, db, onPaper, saveTextRaw, started, tabletOf } from './consent-support.ts';
import { bornOn, made, mouthWith, offered, pickRaw, planned, rowsOf } from './support.ts';

let w: ChargeWorld;
let me: string;
let surgical: string;
let garage: TestGarage;
beforeAll(async () => {
  garage = await startGarage();
  w = await chargeWorld(2030_09_11, { storage: garage.config });
  me = w.dentist.cookie;
  for (const kind of ['extraction', 'implant', 'general'] as const)
    await saveTextRaw(w, me, kind, 0);
  const picks = [{ readyKey: 'extraction_surgical', price: '150000', currency: 'SYP' }];
  const added = rowsOf(await pickRaw(w, picks));
  surgical = added.find((s) => s.dental?.readyKey === 'extraction_surgical')?.id ?? '';
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

describe('a treatment named by its plan and by its record', () => {
  it('is one treatment of the consent', async () => {
    const pull = planned('extracted', 48);
    const patientId = await mouthWith(w, [pull]);
    const draft = await made(w, me, patientId, [[pull.recordId, 'extraction']]);
    const plan = await offered(w, me, draft, WEEK);
    const recordIds = [pull.recordId];
    const consent = await started(w, me, patientId, { planItemIds: [itemOf(plan)], recordIds });
    expect(consent.items).toHaveLength(1);
    await onPaper(w, me, consent);
    expect((await consentsOf(w, me, patientId)).needs).toMatchObject([{ word: 'signed' }]);
  });
});

describe('a consent for work that is done', () => {
  it('names the treatment it was charged as, not any that fits the record', async () => {
    const pull = planned('extracted', 38);
    const patientId = await mouthWith(w, [pull]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(pull.recordId, 38, { charges: [{ serviceId: surgical }] });
    const consent = await started(w, me, patientId, { recordIds: [pull.recordId] });
    expect(consent.items).toMatchObject([{ name: 'قلع جراحي', teeth: [38] }]);
  });
});

describe('planned work that may be one of several treatments', () => {
  const surgicalNeeds = (kind: string) =>
    db()
      .update(service)
      .set({
        dental: sql`jsonb_set(${service.dental}, '{consentKind}', ${JSON.stringify(kind)}::jsonb)`,
      })
      .where(eq(service.id, surgical));

  it.each([
    ['implant', 'the one that needs it', () => surgical],
    ['general', 'the one that needs it', () => surgical],
    ['general', 'another', () => w.service.extraction],
  ] as const)('signed for as «%s» and done as %s', async (kind, _, chargedAs) => {
    await surgicalNeeds(kind);
    try {
      const pull = planned('extracted', 18);
      const patientId = await mouthWith(w, [pull]);
      const recordIds = [pull.recordId];
      await onPaper(w, me, await started(w, me, patientId, { recordIds, kind }));
      expect((await consentsOf(w, me, patientId)).needs).toMatchObject([{ word: 'signed' }]);
      const work = await atWork(w, patientId, w.dentist);
      await work.done(pull.recordId, 18, { ask: true, charges: [{ serviceId: chargedAs() }] });
      expect(mouth(await mouthOf(w, me, patientId)).withoutConsent).toEqual([]);
    } finally {
      await surgicalNeeds('extraction');
    }
  });
});

describe('the chart', () => {
  it('says which work was done without a consent, who went on and when, until it is taken back', async () => {
    const pull = planned('extracted', 28);
    const patientId = await mouthWith(w, [pull]);
    const work = await atWork(w, patientId, w.dentist);
    expect(mouth(await mouthOf(w, me, patientId)).withoutConsent).toEqual([]);
    const charges = [{ serviceId: w.service.extraction }];
    await work.done(pull.recordId, 28, { ask: true, charges });
    expect(mouth(await mouthOf(w, me, patientId)).withoutConsent).toEqual([
      {
        ...{ recordIds: [pull.recordId], word: 'none', on: null, wentOn: true },
        ...{ byName: expect.any(String) as string, at: expect.any(String) as string },
      },
    ]);
    await work.undo(pull.recordId, 28);
    expect(mouth(await mouthOf(w, me, patientId)).withoutConsent).toEqual([]);
  });

  it('counts a signature by the birth date as it is now', async () => {
    const pull = planned('extracted', 18);
    const patientId = await mouthWith(w, [pull]);
    await bornOn(patientId, '1990-01-01');
    const consent = await started(w, me, patientId, { recordIds: [pull.recordId] });
    const signer = { name: 'سامر التجريبي', relation: null, whyNotPatient: null };
    await onPaper(w, me, consent, { signer });
    const standing = async () => (await consentsOf(w, me, patientId)).needs.map((n) => n.word);
    expect(await standing()).toEqual(['signed']);
    // They are sixteen: a guardian was to sign, and nobody did.
    await bornOn(patientId, addDays(DAY, -16 * 366));
    expect(await standing()).toEqual(['none']);
    await bornOn(patientId, '1990-01-01');
    expect(await standing()).toEqual(['signed']);
  });

  it('takes no signature of a sibling for who turns out to be a child', async () => {
    const pull = planned('extracted', 28);
    const patientId = await mouthWith(w, [pull]);
    await bornOn(patientId, '1990-01-01');
    const consent = await started(w, me, patientId, { recordIds: [pull.recordId] });
    const signer = {
      name: 'ريم التجريبية',
      relation: 'sibling',
      whyNotPatient: 'too_ill',
    } as const;
    await onPaper(w, me, consent, { signer });
    const standing = async () => (await consentsOf(w, me, patientId)).needs.map((n) => n.word);
    expect(await standing()).toEqual(['signed']);
    await bornOn(patientId, addDays(DAY, -16 * 366));
    expect(await standing()).toEqual(['none']);
  });

  it('tells a mother’s signature as over, not as none, for who turns out to have been 18', async () => {
    const pull = planned('extracted', 38);
    const patientId = await mouthWith(w, [pull]);
    await bornOn(patientId, addDays(DAY, -16 * 366));
    const consent = await started(w, me, patientId, { recordIds: [pull.recordId] });
    const signer = { name: 'هالة التجريبية', relation: 'mother', whyNotPatient: null } as const;
    await onPaper(w, me, consent, { signer });
    const standing = async () => (await consentsOf(w, me, patientId)).needs.map((n) => n.word);
    expect(await standing()).toEqual(['signed']);
    await bornOn(patientId, '1990-01-01');
    expect(await standing()).toEqual(['old']);
  });
});

// Last: it moves the clock.
describe('a treatment whose offer ran out', () => {
  it('is listed once, by its plan, and a new plan of it says it in its turn', async () => {
    const pull = planned('extracted', 48);
    const patientId = await mouthWith(w, [pull]);
    const plan = async (name: string, until: string) => {
      const draft = await made(w, me, patientId, [[pull.recordId, 'extraction']], { name });
      return offered(w, me, draft, until);
    };
    const old = await plan('خطة أولى', DAY);
    w.clock.advanceBy(24 * 60 * 60_000);
    // Yesterday’s session is over.
    me = await tabletOf(w, w.dentist);
    const needs = async () => (await consentsOf(w, me, patientId)).needs;
    expect(await needs()).toMatchObject([{ planItemId: itemOf(old), planName: 'خطة أولى' }]);
    const next = await plan('خطة ثانية', WEEK);
    expect(await needs()).toMatchObject([{ planItemId: itemOf(next), planName: 'خطة ثانية' }]);
  });
});
