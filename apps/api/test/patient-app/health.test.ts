// Spec A-11b criteria 27, 48, 49, 57 (slice A-11b-04): what an account says of a person's health, the
// clinics that see it, and what it is there: the patient's own word, which counts in the allergy check
// and never as the clinic's «لا حساسية معروفة».
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { PersonHealth } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { enableList } from '../clinical/diagnoses-support.ts';
import {
  alerts,
  alertsOf,
  confirmOf,
  endItemOf,
  history,
  historyOf,
} from '../clinical/history-support.ts';
import {
  AMOXICILLIN,
  draftOf,
  line,
  PARACETAMOL,
  pageOf,
  visitFor,
} from '../clinical/prescriptions-support.ts';
import type { Member } from '../queue/support.ts';
import {
  type App,
  type AppWorld,
  appWorld,
  auditOf,
  corrected,
  LAILA,
  ok,
  said,
  withOwnChart,
} from './support.ts';

let w: AppWorld;
let doctor: Member;
beforeAll(async () => {
  w = await appWorld(2028_01_04, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  doctor = await w.doctor();
  await enableList('drugs', '2026.1');
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
});

const items = (...list: string[]) => ({ says: 'items', items: list });
const NONE = { says: 'none', items: [] };
const EMPTY = { allergies: null, chronic: null, medicines: null, blood: null };
const saveRaw = (app: App, id: string, body: Record<string, unknown>, expectVersion: number) =>
  app.raw('PUT', `/patient/persons/${id}/health`, {
    commandId: randomUUID(),
    ...EMPTY,
    ...body,
    expectVersion,
  });
const save = async (...of: Parameters<typeof saveRaw>) =>
  PersonHealth.parse(ok(await saveRaw(...of)));
const read = async (app: App, id: string) =>
  PersonHealth.parse(await app.call('GET', `/patient/persons/${id}/health`));
const share = async (app: App, id: string, on: boolean, clinicId = w.clinic.clinicId) =>
  PersonHealth.parse(
    await app.call('PUT', `/patient/persons/${id}/health/sharing`, {
      commandId: randomUUID(),
      clinicId,
      on,
    }),
  );

describe('the answers (criterion 27)', () => {
  it('are kept for a person, changed at the version read', async () => {
    const app = await w.phoneApp();
    const me = await app.self();
    expect(await read(app, me.id)).toMatchObject({ ...EMPTY, version: 0, sharedWith: [] });
    const saved = await save(app, me.id, { allergies: items('بنسلين'), blood: 'O+' }, 0);
    expect(saved).toMatchObject({ allergies: items('بنسلين'), blood: 'O+', version: 1 });
    expect(said(await saveRaw(app, me.id, {}, 0))).toEqual([409, 'stale']);
    const command = { commandId: randomUUID(), ...EMPTY, chronic: NONE, expectVersion: 1 };
    const url = `/patient/persons/${me.id}/health`;
    const first = await app.call('PUT', url, command);
    expect(await app.call('PUT', url, command)).toEqual(first);
    const wrong = { allergies: { says: 'items', items: [] } };
    expect((await saveRaw(app, me.id, wrong, 2)).statusCode).toBe(400);
  });
});

describe('shared with a clinic (criteria 48, 49)', () => {
  it('goes there only when asked, as the patient’s own word', async () => {
    const { app, chart, me } = await withOwnChart(w);
    await save(app, me.id, { allergies: items('بنسلين'), chronic: items('ربو') }, 0);
    const before = history(await historyOf(w, doctor.cookie, chart.id));
    expect([before.items, before.patientSays]).toEqual([[], null]);

    const shared = await share(app, me.id, true);
    expect(shared.sharedWith).toMatchObject([{ clinicId: w.clinic.clinicId, on: true }]);
    const after = history(await historyOf(w, doctor.cookie, chart.id));
    expect(after.items.map((i) => [i.type, i.source])).toEqual(
      expect.arrayContaining([
        ['allergy', 'self_reported'],
        ['chronic', 'self_reported'],
      ]),
    );
    expect(after.noKnownAllergy).toBeNull();
    expect((await auditOf(chart.id, 'patient.health')).map((e) => e.event)).toEqual([
      'patient.health_shared',
    ]);

    // Each change follows, once.
    await save(app, me.id, { allergies: items('بنسلين', 'أسبرين') }, 1);
    const active = history(await historyOf(w, doctor.cookie, chart.id)).items.filter(
      (i) => i.ended === null,
    );
    expect(active.map((i) => i.type)).toEqual(['allergy', 'allergy']);

    // Stopped: what the clinic has stays, and no change reaches it.
    const stopped = await share(app, me.id, false);
    expect(stopped.sharedWith).toMatchObject([{ on: false }]);
    await save(app, me.id, { allergies: items('لاتكس') }, 2);
    const kept = history(await historyOf(w, doctor.cookie, chart.id)).items;
    expect(kept.filter((i) => i.ended === null)).toHaveLength(2);
  });

  it('an allergy they named is in the check of a prescription; «لا يوجد» is not one', async () => {
    const { app, chart, me } = await withOwnChart(w);
    await save(app, me.id, { allergies: NONE }, 0);
    await share(app, me.id, true);
    const said = history(await historyOf(w, doctor.cookie, chart.id));
    expect(said.noKnownAllergy).toBeNull();
    expect(said.patientSays).not.toBeNull();
    const { visitId } = await visitFor(w, doctor, chart.id);
    const { id } = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    const states = async (of: string) =>
      (await pageOf(w, doctor.cookie, of)).prescription.lines.map(
        (l) => l.safety.cause ?? l.safety.state,
      );
    // Nothing recorded to compare with: not «checked and clear».
    expect(await states(id)).toEqual(['allergy_not_recorded']);

    await save(app, me.id, { allergies: items('أموكسيسيلين') }, 1);
    const second = await visitFor(w, doctor, chart.id);
    const draft = await draftOf(w, doctor.cookie, second.visitId, [line(AMOXICILLIN)]);
    expect(await states(draft.id)).toEqual(['match']);
    const shown = alerts(await alertsOf(w, doctor.cookie, chart.id)).alerts;
    expect(shown.map((a) => a.kind)).toContain('allergy');
  });

  it('never touches what a doctor confirmed', async () => {
    const { app, chart, me } = await withOwnChart(w);
    await save(app, me.id, { allergies: items('بنسلين') }, 0);
    await share(app, me.id, true);
    const [told] = history(await historyOf(w, doctor.cookie, chart.id)).items;
    expect((await confirmOf(w, doctor.cookie, told?.id ?? '')).statusCode).toBe(200);
    await save(app, me.id, { allergies: NONE }, 1);
    const [kept] = history(await historyOf(w, doctor.cookie, chart.id)).items;
    expect(kept).toMatchObject({ id: told?.id, ended: null });
  });

  it('what a member ended comes back only when it is said anew', async () => {
    const { app, chart, me } = await withOwnChart(w);
    await save(app, me.id, { allergies: items('بنسلين') }, 0);
    await share(app, me.id, true);
    const active = async () =>
      history(await historyOf(w, doctor.cookie, chart.id)).items.filter((i) => i.ended === null);
    const [told] = await active();
    const end = { expectVersion: 1, on: '2026-12-01', reason: 'نُفيت' };
    ok(await endItemOf(w, doctor.cookie, told?.id ?? '', end));
    await save(app, me.id, { allergies: items('بنسلين'), chronic: items('ربو') }, 1);
    expect((await active()).map((i) => i.type)).toEqual(['chronic']);
    await save(app, me.id, { chronic: items('ربو') }, 2);
    await save(app, me.id, { allergies: items('بنسلين'), chronic: items('ربو') }, 3);
    expect((await active()).map((i) => i.type).sort()).toEqual(['allergy', 'chronic']);
  });

  it('goes nowhere it is not linked, and stops with the link', async () => {
    const { app, chart, me, link } = await withOwnChart(w);
    await save(app, me.id, { allergies: items('بنسلين') }, 0);
    const other = await w.world.clinic();
    const url = `/patient/persons/${me.id}/health/sharing`;
    const body = { commandId: randomUUID(), clinicId: other.clinicId, on: true };
    expect((await app.raw('PUT', url, body)).statusCode).toBe(404);
    await share(app, me.id, true);
    await app.call('DELETE', `/patient/links/${link.id}`);
    expect((await read(app, me.id)).sharedWith).toEqual([]);
    expect((await auditOf(chart.id, 'patient.health')).map((e) => e.event)).toEqual([
      'patient.health_shared',
      'patient.health_stopped',
    ]);
  });
});

describe('an adult’s own answers (criterion 49)', () => {
  it('are read by whom they let see their file, and changed by them alone', async () => {
    const giver = await withOwnChart(w);
    await save(giver.app, giver.me.id, { allergies: items('بنسلين') }, 0);
    const app = await w.phoneApp();
    const person = await app.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    expect((await read(app, person.id)).allergies).toBeNull();
    const { code } = (await giver.app.call('POST', '/patient/consents/codes', {
      commandId: randomUUID(),
    })) as { code: string };
    await app.call('POST', `/patient/persons/${person.id}/consent`, {
      commandId: randomUUID(),
      code,
    });
    const seen = await read(app, person.id);
    expect(seen).toMatchObject({ allergies: items('بنسلين'), readOnly: true });
    expect((await saveRaw(app, person.id, {}, 1)).statusCode).toBe(403);
    // The clinic the consent was given in keeps that they were read, by the link alone.
    const kept = await auditOf(giver.chart.id, 'patient.health_read');
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.map((e) => [e.actorId, e.data])).toContainEqual([
      null,
      { linkId: (await app.person(person.id)).links[0]?.id },
    ]);
  });

  it('are said by them alone: another account writes nothing into their chart', async () => {
    const wife = await withOwnChart(w);
    const app = await w.phoneApp();
    await corrected(w, wife.chart, { secondPhone: app.phone });
    const person = await app.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    await app.linkNamed(LAILA.given, person.id, 1984);
    await save(app, person.id, { allergies: items('بنسلين') }, 0);
    await share(app, person.id, true);
    const { items: told, patientSays } = history(await historyOf(w, doctor.cookie, wife.chart.id));
    expect([told, patientSays]).toEqual([[], null]);
  });
});
