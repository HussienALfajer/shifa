// Spec B-02c criteria 6 to 8 (slice B-02-09): the device in the patient's hands. The session is locked by
// the server for every route but the page itself, the session's read and signing out; the signature
// makes a numbered document; the password of the member opens the session again.
import { randomUUID } from 'node:crypto';
import { SessionView } from '@shifa/contracts';
import { dentalConsentItem, patient, storedFile } from '@shifa/db';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { documentOf } from '../clinical/prescriptions-support.ts';
import { pdfRow, printOf } from '../clinical/prints-support.ts';
import { setRaw } from '../clinical/releases-support.ts';
import { dentalAudit } from '../clinical/teeth-support.ts';
import { merged } from '../patients/merge-support.ts';
import { DAY, get, post } from '../queue/support.ts';
import {
  cancelRaw,
  consentIn,
  consentNow,
  consentRow,
  consentsOf,
  consentsRaw,
  db,
  handedOver,
  handOverRaw,
  leaveRaw,
  onPaper,
  pageOf,
  pageRaw,
  pulling,
  refuseRaw,
  returned,
  returnRaw,
  STROKES,
  saveTextRaw,
  signedAs,
  signRaw,
  started,
  TEXT,
  tabletOf,
  withdrawRaw,
} from './consent-support.ts';
import { bornOn, figures, newChart, type PlanWorld, planWorld, refusal } from './support.ts';

let w: PlanWorld;
let me: string;
let garage: TestGarage;
beforeAll(async () => {
  garage = await startGarage();
  w = await planWorld(2030_09_02, { storage: garage.config });
  me = w.dentist.cookie;
  await saveTextRaw(w, me, 'extraction', 0);
}, 240_000);
afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const LINE = 'السن قريب من العصب.';
/** A consent in the hands of the patient, on a tablet of the dentist. */
async function withPatient() {
  const { patientId, consent, recordId } = await pulling(w, 48, { line: LINE });
  const tablet = await tabletOf(w, w.dentist);
  await handedOver(w, tablet, consent);
  return { patientId, consent, recordId, tablet };
}
const sessionOf = async (cookie: string) =>
  SessionView.parse(okBody(await get(w.world.app, '/auth/session', cookie)));
const itemsRow = async (id: string) => {
  const [row] = await db()
    .select()
    .from(dentalConsentItem)
    .where(eq(dentalConsentItem.consentId, id));
  return row ?? { recordIds: [] };
};
const signatures = () =>
  db().$count(
    storedFile,
    and(eq(storedFile.tenantId, w.clinic.clinicId), eq(storedFile.purpose, 'consent_signature')),
  );

describe('the locked session', () => {
  it('answers 423 on every route a member has, but on the page, the session and signing out', async () => {
    const { tablet } = await withPatient();
    const open: string[] = [];
    for (const route of w.world.app.routes) {
      const [method, path] = route.split(' ') as ['GET', string];
      if (route === 'POST /auth/sign-out') continue;
      const send = (cookie?: string) =>
        w.world.app.app.inject({
          ...{ method, url: path.replaceAll(/:[A-Za-z]+/g, randomUUID()) },
          ...(cookie === undefined ? {} : { headers: { cookie } }),
          ...(['GET', 'HEAD'].includes(method) ? {} : { payload: {} }),
        });
      // What asks for no session is anybody's.
      if ((await send()).statusCode !== 401) continue;
      const res = await send(tablet);
      if (res.statusCode !== 423) open.push(route);
      else expect(res.json()).toMatchObject({ error: { code: 'with_patient' } });
    }
    const members = open.filter((r) => !/ \/(patient|screen)\//.test(r));
    expect(members.sort()).toEqual([
      'GET /auth/session',
      'GET /consent-page',
      'POST /consent-page/leave',
      'POST /consent-page/return',
      'POST /consent-page/sign',
    ]);
    expect((await sessionOf(tablet)).withPatient).toBe(true);
    // The member's other devices go on; signing out here ends this one alone.
    expect((await sessionOf(me)).withPatient).toBeUndefined();
    expect((await post(w.world.app, '/auth/sign-out', {}, tablet)).statusCode).toBe(204);
    expect((await get(w.world.app, '/auth/session', tablet)).statusCode).toBe(401);
  }, 120_000);

  it('opens again with the member’s own password alone, and the consent waits as before', async () => {
    const { patientId, consent, tablet } = await withPatient();
    expect(await consentNow(w, me, consent.id)).toMatchObject({ state: 'with_patient' });
    expect(refusal(await returnRaw(w, tablet, 'not the password 1'))).toEqual([
      ...[401, 'wrong_password'],
    ]);
    expect(refusal(await consentsRaw(w, tablet, patientId))).toEqual([423, 'with_patient']);
    expect(returned(await returnRaw(w, tablet))).toEqual({ consentId: consent.id, patientId });
    expect((await consentsRaw(w, tablet, patientId)).statusCode).toBe(200);
    expect((await sessionOf(tablet)).withPatient).toBeUndefined();
    expect(await consentNow(w, me, consent.id)).toMatchObject({ state: 'draft' });
    for (const res of [
      await pageRaw(w, tablet),
      await signRaw(w, tablet),
      await leaveRaw(w, tablet),
      await returnRaw(w, tablet),
    ]) {
      expect(refusal(res)).toEqual([409, 'not_with_patient']);
    }
    const events = (await dentalAudit(w.clinic.clinicId)).filter((r) => r.targetId === consent.id);
    expect(events.map((r) => r.event)).toEqual([
      ...['dental.consent_started', 'dental.consent_handed_over', 'dental.consent_returned'],
    ]);
  });

  it('is locked once by a command: sent again after the return it locks nothing', async () => {
    const { consent } = await pulling(w);
    const tablet = await tabletOf(w, w.dentist);
    const body = { commandId: randomUUID() };
    expect((await handOverRaw(w, tablet, consent, body)).statusCode).toBe(204);
    await returnRaw(w, tablet);
    expect((await handOverRaw(w, tablet, consent, body)).statusCode).toBe(204);
    expect((await sessionOf(tablet)).withPatient).toBeUndefined();
  });
});

describe('the page', () => {
  it('shows what the consent says and nothing else of the chart, and its read is audited', async () => {
    const { patientId, consent, tablet } = await withPatient();
    const page = await pageOf(w, tablet);
    expect(page).toMatchObject({
      ...{ state: 'with_patient', number: null, signedAt: null, logo: null },
      content: {
        ...{ minor: false, line: LINE, items: consent.items, dentistName: consent.dentistName },
        text: { source: 'clinic', version: '1', ...TEXT },
      },
    });
    expect(page.memberName).toBe(consent.dentistName);
    expect(JSON.stringify(page)).not.toMatch(new RegExp(`${patientId}|${consent.id}`));
    const rows = await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed');
    expect(rows.at(-1)).toMatchObject({
      targetId: patientId,
      data: { part: 'consent_page', consentId: consent.id },
    });
  });

  it('«لا أريد التوقيع الآن» stays locked, and can still be signed', async () => {
    const { consent, tablet } = await withPatient();
    expect((await leaveRaw(w, tablet)).statusCode).toBe(204);
    expect((await leaveRaw(w, tablet)).statusCode).toBe(204);
    const left = await pageOf(w, tablet);
    expect([left.state, left.content !== null]).toEqual(['left', true]);
    const { number } = signedAs(await signRaw(w, tablet));
    expect(await consentNow(w, me, consent.id)).toMatchObject({ state: 'signed', number });
  });

  it('has nothing to sign once the consent went elsewhere', async () => {
    const { patientId, consent, tablet } = await withPatient();
    // Handed over again on another tablet: this one's hand-over is no more.
    const second = await tabletOf(w, w.dentist);
    await handedOver(w, second, await consentNow(w, me, consent.id));
    // It says so, with the way back to the clinic, and nothing of the chart; nothing is signed on it.
    expect(await pageOf(w, tablet)).toMatchObject({
      ...{ state: 'left', content: null, number: null, memberName: expect.any(String) as string },
    });
    expect(refusal(await signRaw(w, tablet))).toEqual([409, 'not_with_patient']);
    expect(returned(await returnRaw(w, tablet))).toEqual({ consentId: null, patientId: null });
    expect((await sessionOf(tablet)).withPatient).toBeUndefined();
    // The other one is not taken back by it. Refused at the desk while they read:
    const now = await consentNow(w, me, consent.id);
    expect(now.state).toBe('with_patient');
    expect((await refuseRaw(w, me, now)).statusCode).toBe(200);
    expect(await pageOf(w, second)).toMatchObject({ state: 'left', content: null });
    expect(refusal(await signRaw(w, second))).toEqual([409, 'not_with_patient']);
    expect(returned(await returnRaw(w, second))).toEqual({ consentId: consent.id, patientId });
    expect((await consentNow(w, me, consent.id)).state).toBe('refused');
  });
});

describe('the signature', () => {
  it('makes the numbered document, whose hash nothing after it changes', async () => {
    const { patientId, consent, tablet } = await withPatient();
    const before = await signatures();
    const { number, signedAt } = signedAs(await signRaw(w, tablet));
    expect(number).toMatch(/^2026-\d{6}$/);
    expect(await signatures()).toBe(before + 1);
    expect(await pageOf(w, tablet)).toMatchObject({
      ...{ state: 'signed', content: null, number, signedAt },
    });
    // Another signature is refused with the number of the first.
    const again = await signRaw(w, tablet);
    expect(refusal(again)).toEqual([409, 'already_signed']);
    expect(figures(again)).toMatchObject({ consentNumber: number });
    expect(await signatures()).toBe(before + 1);

    const signed = await consentNow(w, me, consent.id);
    expect(signed).toMatchObject({
      ...{ state: 'signed', number, on: DAY, signedAt, allowed: ['withdraw', 'cancel'] },
      signedBy: { name: 'سامر التجريبي', relation: null, whyNotPatient: null },
      presentName: consent.dentistName,
    });
    // Six months for an extraction.
    expect(signed.validUntil?.slice(0, 7)).toBe('2027-06');
    const id = signed.documentId ?? '';
    const paper = await documentOf(w, me, id);
    expect(paper.page.consent).toMatchObject({
      ...{ kind: 'extraction', how: 'screen', signedAt, signedOn: DAY, line: LINE },
      ...{ text: { version: '1', ...TEXT }, items: consent.items },
    });
    expect(paper.images?.signature).toMatch(/^data:image\/png/);
    expect(paper.document).toMatchObject({ kind: 'dental_consent', number, state: 'issued' });
    expect(paper.document.allowed).toEqual(['print_document']);

    // Everything around it changes: its text, the chart, the consent itself; not the paper.
    const { page } = paper;
    const kept = await pdfRow(id);
    await saveTextRaw(w, me, 'extraction', 1, { title: 'نص جديد' });
    const other = await newChart(w);
    await merged(w.world, w.owner, other, patientId);
    const moved = await consentNow(w, me, consent.id);
    expect([moved.patientId, moved.version]).toEqual([other, signed.version + 1]);
    // What it names it still covers, on the chart it is on now.
    expect((await consentsOf(w, me, other)).needs.map((n) => n.word)).toEqual(['signed']);
    const back = consentIn(await withdrawRaw(w, me, moved));
    const after = await documentOf(w, me, id);
    expect(after.page).toEqual({ ...page, mark: after.page.mark });
    expect(after.page.mark).toMatchObject({ kind: 'withdrawn', withdrawnOn: DAY });
    const { page: printed } = await printOf(w, me, id);
    expect(printed.mark).toMatchObject({ kind: 'withdrawn', withdrawnOn: DAY });
    await cancelRaw(w, me, back);
    const gone = await documentOf(w, me, id);
    expect(gone.document.state).toBe('cancelled');
    expect({ ...gone.page, mark: null }).toEqual({ ...page, mark: null });
    expect(await pdfRow(id)).toEqual(kept);
    // Another consent takes a signature of its own.
    const next = await withPatient();
    expect(signedAs(await signRaw(w, next.tablet)).number).not.toBe(number);
    const files = [await consentRow(consent.id), await consentRow(next.consent.id)];
    expect(new Set(files.map((f) => f.signatureFileId)).size).toBe(2);
  });

  it('whose answer was lost is found again under its own command, and once', async () => {
    const { tablet } = await withPatient();
    const before = await signatures();
    const body = { commandId: randomUUID() };
    const first = signedAs(await signRaw(w, tablet, body));
    expect(signedAs(await signRaw(w, tablet, body))).toEqual(first);
    const other = await signRaw(w, tablet, { ...body, name: 'غيره التجريبي' });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
    // Two at the same moment, of one command and of two.
    const next = await withPatient();
    const same = { commandId: randomUUID() };
    const [a, b, c] = await Promise.all([
      signRaw(w, next.tablet, same),
      signRaw(w, next.tablet, same),
      signRaw(w, next.tablet),
    ]);
    const made = [a, b, c].filter((r) => r.statusCode === 200).map((r) => signedAs(r).number);
    expect(new Set(made).size).toBe(1);
    expect([a, b, c].filter((r) => r.statusCode !== 200).map(refusal)).toEqual(
      made.length === 2 ? [[409, 'already_signed']] : [a, b].map(() => [409, 'already_signed']),
    );
    expect(await signatures()).toBe(before + 2);
  });

  it('that is empty or a slip of the pen is refused, and nothing is kept', async () => {
    const { consent, tablet } = await withPatient();
    const before = await signatures();
    const dot = { signature: { strokes: [{ points: [10, 10, 12, 11] }] } };
    expect(refusal(await signRaw(w, tablet, dot))).toEqual([
      ...[400, 'validation_failed', 'empty_signature'],
    ]);
    expect(await signatures()).toBe(before);
    expect((await consentNow(w, me, consent.id)).state).toBe('with_patient');
  });

  it('is of a parent or guardian under 18, and of another person only with the reason', async () => {
    const needed = [400, 'validation_failed', 'guardian_needed'];
    const { patientId, consent, tablet } = await withPatient();
    const other = { name: 'هالة التجريبية', relation: 'spouse' };
    expect(refusal(await signRaw(w, tablet, other))).toEqual(needed);
    await bornOn(patientId, `${String(Number(DAY.slice(0, 4)) - 10)}-03-05`);
    expect((await pageOf(w, tablet)).content?.minor).toBe(true);
    const why = { ...other, whyNotPatient: 'cannot_write' };
    for (const body of [{}, other, why]) {
      expect(refusal(await signRaw(w, tablet, body))).toEqual(needed);
    }
    signedAs(await signRaw(w, tablet, { name: 'هالة التجريبية', relation: 'mother' }));
    expect((await consentNow(w, me, consent.id)).signedBy).toEqual({
      ...{ name: 'هالة التجريبية', relation: 'mother', whyNotPatient: null },
    });
    const adult = await withPatient();
    signedAs(await signRaw(w, adult.tablet, why));
    expect((await consentNow(w, me, adult.consent.id)).signedBy).toEqual(why);
  });

  it('is of a parent while an age that was typed may still be under 18, until it is not', async () => {
    const { patientId, consent, tablet } = await withPatient();
    // «17» typed today: they turn 18 within a year, on a day nobody knows.
    const born = (birthDate: string, birthDateEstimated: boolean) =>
      db().update(patient).set({ birthDate, birthDateEstimated }).where(eq(patient.id, patientId));
    const year = Number(DAY.slice(0, 4));
    await born(`${String(year - 17)}${DAY.slice(4)}`, true);
    expect((await pageOf(w, tablet)).content?.minor).toBe(true);
    expect(refusal(await signRaw(w, tablet))).toEqual([
      ...[400, 'validation_failed', 'guardian_needed'],
    ]);
    signedAs(await signRaw(w, tablet, { name: 'هالة التجريبية', relation: 'mother' }));
    const signed = await consentNow(w, me, consent.id);
    expect(signed.signedBy?.relation).toBe('mother');
    // Their real birth date, known since: they sign themselves from their 18th birthday.
    const birthday = addDays(DAY, 30);
    await born(`${String(Number(birthday.slice(0, 4)) - 18)}${birthday.slice(4)}`, false);
    expect((await consentNow(w, me, consent.id)).validUntil).toBe(addDays(DAY, 29));
  });
});

describe('a refusal the patient signed', () => {
  it('is a numbered document of its own, with their reason and signature', async () => {
    const { consent } = await pulling(w);
    const signer = { name: 'سامر التجريبي', relation: null, whyNotPatient: null };
    const asked = { reason: 'يخاف من القلع', signature: STROKES };
    expect(refusal(await refuseRaw(w, me, consent, asked))).toEqual([400, 'validation_failed']);
    const commandId = randomUUID();
    const body = { ...asked, signer, commandId };
    const refused = consentIn(await refuseRaw(w, me, consent, body));
    expect(refused).toMatchObject({
      ...{ state: 'refused', on: DAY, signedAt: null, signedBy: signer, validUntil: null },
      ...{ reason: asked.reason, allowed: ['cancel'] },
    });
    expect(refused.number).toMatch(/^2026-\d{6}$/);
    expect(consentIn(await refuseRaw(w, me, consent, body)).number).toBe(refused.number);
    const { page, images } = await documentOf(w, me, refused.documentId ?? '');
    expect(page.consent).toMatchObject({ how: 'refused', signedOn: DAY, reason: asked.reason });
    expect(images?.signature).not.toBeNull();
    // In the patient's app it would read as a consent: it is never sent there.
    const sent = await setRaw(w, me, 'documents', refused.documentId ?? '', true, 0);
    expect(refusal(sent)).toEqual([403, 'forbidden']);
    // It can be asked again: another consent is started and signed.
    const [tooth] = (await itemsRow(consent.id)).recordIds;
    const again = await started(w, me, consent.patientId, { recordIds: [tooth ?? ''] });
    expect((await onPaper(w, me, again)).consent.state).toBe('on_paper');
  });
});
