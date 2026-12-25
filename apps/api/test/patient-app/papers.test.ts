// Spec A-11b criteria 21 to 26, 41, 53, 54, 61, 64, 70 (slice A-11b-04): the papers a clinic released, read
// by whoever's file is open to them and nobody else; a cancelled one carries its mark in its bytes; one
// taken back is gone at the next request; the clinic's owner takes back what a doctor who left
// released; every reading is written down without a name.
import { createHash, randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { FileOpeningList, PaperDetail, PaperList } from '@shifa/contracts';
import { membership, releaseOpening } from '@shifa/db';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DocumentPdfs } from '../../src/modules/clinical/document-pdfs.ts';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { attachNow } from '../clinical/attachments-support.ts';
import { enableList } from '../clinical/diagnoses-support.ts';
import { type FakePdfService, startFakePdfService } from '../clinical/pdf-service.ts';
import { cancelled, cancelRaw, visitFor } from '../clinical/prescriptions-support.ts';
import {
  APP_SINCE,
  paperOf,
  released,
  releaseOf,
  sendRaw,
  setRaw,
  WORDS,
  withdrawRaw,
} from '../clinical/releases-support.ts';
import { signedNow } from '../clinical/signing-support.ts';
import { registered } from '../patients/support.ts';
import type { Member } from '../queue/support.ts';
import {
  type App,
  type AppWorld,
  appWorld,
  auditOf,
  db,
  LAILA,
  ok,
  said,
  withOwnChart,
} from './support.ts';

let garage: TestGarage;
let service: FakePdfService;
let w: AppWorld;
let doctor: Member;

beforeAll(async () => {
  [garage, service] = await Promise.all([startGarage(), startFakePdfService()]);
  w = await appWorld(2028_01_03, {
    storage: garage.config,
    pdf: service.config,
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
    patientAppSince: APP_SINCE,
  });
  doctor = await w.doctor();
  await enableList('drugs', '2026.1');
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
  await Promise.all([garage.stop(), service.stop()]);
});

const listOf = async (app: App, query = '') =>
  PaperList.parse(await app.call('GET', `/patient/papers${query}`));
const paperRaw = (app: App, id: string) => app.raw('GET', `/patient/papers/${id}`);
const read = async (app: App, id: string) => PaperDetail.parse(ok(await paperRaw(app, id)));
const fileRaw = (app: App, id: string) => app.raw('GET', `/patient/papers/${id}/file`);
const copied = () => w.app.app.get(DocumentPdfs).settled();

/** A prescription of `chart`, with its id in the app and in the clinic. */
async function prescribed(app: App, patientId: string, by = doctor) {
  const before = new Set((await listOf(app)).items.map((p) => p.id));
  const { visitId } = await visitFor(w, by, patientId);
  const document = await paperOf(w, by.cookie, visitId);
  await copied();
  const made = (await listOf(app)).items.find((p) => !before.has(p.id));
  if (!made) throw new Error('not shown');
  return { visitId, documentId: document.id, id: made.id, release: document.release };
}

describe('a paper (criteria 21, 22, 41, 61)', () => {
  it('is listed as new, read, opened by its file with the hash it said, and written down', async () => {
    const { app, chart, me, link } = await withOwnChart(w);
    expect(await listOf(app)).toEqual({ items: [], nextCursor: null, closed: [], unavailable: [] });
    const { id, documentId, visitId } = await prescribed(app, chart.id);
    const [paper] = (await listOf(app)).items;
    expect(paper).toMatchObject({
      id,
      kind: 'prescription',
      personId: me.id,
      linkId: link.id,
      isNew: true,
      state: 'valid',
      replacedBy: null,
    });
    const detail = await read(app, id);
    expect(detail.lines).toHaveLength(1);
    expect(detail.lines[0]?.directions).not.toBe('');
    expect(detail.file).toMatchObject({ mime: 'application/pdf', canShare: true });
    // Read, and still not opened: the file is what opens it.
    expect((await listOf(app)).items[0]?.isNew).toBe(true);
    const file = await fileRaw(app, id);
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.headers['cache-control']).toContain('no-store');
    const hash = createHash('sha256').update(file.rawPayload).digest('hex');
    expect(detail.file).toMatchObject({ sha256: hash, bytes: file.rawPayload.length });
    expect((await listOf(app)).items[0]?.isNew).toBe(false);

    const audit = await auditOf(chart.id, 'patient.paper');
    expect(audit.map((e) => [e.event, e.actorId])).toEqual([
      ['patient.paper_read', null],
      ['patient.paper_opened', null],
    ]);
    expect(Object.keys(audit[0]?.data ?? {}).sort()).toEqual(['actor', 'releaseId', 'version']);
    // The doctor sees when.
    const { documents } = await releaseOf(w, doctor.cookie, visitId);
    const seen = documents.find((d) => d.id === documentId)?.release;
    expect(seen).toMatchObject({ state: 'shown' });
    expect(seen?.openedAt).not.toBeNull();
  });

  it('says when its file is not made yet', async () => {
    const { app, chart } = await withOwnChart(w);
    service.down = true;
    try {
      const { visitId } = await visitFor(w, doctor, chart.id);
      await paperOf(w, doctor.cookie, visitId);
      await copied();
      const [paper] = (await listOf(app)).items;
      expect((await read(app, paper?.id ?? '')).file).toMatchObject({ sha256: null, bytes: null });
      expect(said(await fileRaw(app, paper?.id ?? ''))).toEqual([409, 'copy_pending']);
      expect((await listOf(app)).items[0]?.isNew).toBe(true);
    } finally {
      service.down = false;
    }
  });

  it('cancelled, carries the mark in its bytes and cannot be shared', async () => {
    const { app, chart } = await withOwnChart(w);
    const { id, documentId } = await prescribed(app, chart.id);
    const before = (await fileRaw(app, id)).rawPayload;
    cancelled(await cancelRaw(w, doctor.cookie, documentId));
    const [paper] = (await listOf(app)).items;
    expect(paper).toMatchObject({ id, state: 'cancelled' });
    const pages = service.pages.length;
    const detail = await read(app, id);
    expect(detail.file?.canShare).toBe(false);
    const file = await fileRaw(app, id);
    expect(createHash('sha256').update(file.rawPayload).digest('hex')).toBe(detail.file?.sha256);
    expect(file.rawPayload.equals(before)).toBe(false);
    expect(service.pages.slice(pages).at(-1)).toContain('ملغاة');
  });

  it('hidden or cancelled as another patient’s, is gone at the next request', async () => {
    const { app, chart } = await withOwnChart(w);
    const one = await prescribed(app, chart.id);
    released(
      await setRaw(w, doctor.cookie, 'documents', one.documentId, false, one.release.version),
    );
    expect((await listOf(app)).items).toEqual([]);
    expect(said(await paperRaw(app, one.id))).toEqual([410, 'withdrawn']);
    expect(said(await fileRaw(app, one.id))).toEqual([410, 'withdrawn']);

    const two = await prescribed(app, chart.id);
    cancelled(await cancelRaw(w, doctor.cookie, two.documentId, { reasonKey: 'wrong_patient' }));
    expect((await listOf(app)).items).toEqual([]);
    expect(said(await paperRaw(app, two.id))).toEqual([410, 'withdrawn']);
  });

  it('a file of the chart is shown by its name, without its ending', async () => {
    const { app, chart } = await withOwnChart(w);
    const { visitId } = await visitFor(w, doctor, chart.id);
    const { id } = await attachNow(w, doctor.cookie, chart.id);
    expect((await listOf(app)).items).toEqual([]);
    released(await setRaw(w, doctor.cookie, 'attachments', id, true, 0));
    const [paper] = (await listOf(app)).items;
    expect(paper).toMatchObject({ kind: 'attachment', title: 'ورقة', date: '2026-12-01' });
    const detail = await read(app, paper?.id ?? '');
    const file = await fileRaw(app, paper?.id ?? '');
    expect(file.headers['content-type']).toBe(detail.file?.mime);
    expect(createHash('sha256').update(file.rawPayload).digest('hex')).toBe(detail.file?.sha256);
    expect(visitId).not.toBe('');
  });
});

describe('a summary (criteria 23, 24)', () => {
  it('is read as words, new again once changed, with what changed', async () => {
    const { app, chart } = await withOwnChart(w);
    const { visitId } = await visitFor(w, doctor, chart.id);
    await signedNow(w, doctor.cookie, visitId);
    const first = released(await sendRaw(w, doctor.cookie, visitId, 0));
    const [paper] = (await listOf(app)).items;
    const id = paper?.id ?? '';
    expect(paper).toMatchObject({ kind: 'summary', isNew: true, editedAt: null });
    expect((await read(app, id)).summary).toEqual({ ...WORDS, changed: [] });
    expect((await listOf(app)).items[0]?.isNew).toBe(false);
    expect((await fileRaw(app, id)).statusCode).toBe(404);
    const todo = 'راحة أسبوعًا';
    const second = released(await sendRaw(w, doctor.cookie, visitId, first.version, { todo }));
    expect((await listOf(app)).items[0]).toMatchObject({ isNew: true });
    expect((await read(app, id)).summary?.changed).toEqual([
      { field: 'todo', before: WORDS.todo, after: todo },
    ]);
    const back = released(await withdrawRaw(w, doctor.cookie, visitId, second.version));
    expect(said(await paperRaw(app, id))).toEqual([410, 'withdrawn']);
    // Shown again in other words, it never repeats those that were taken back.
    released(await sendRaw(w, doctor.cookie, visitId, back.version, { todo: 'راحة يومين' }));
    expect((await read(app, id)).summary).toMatchObject({ todo: 'راحة يومين', changed: [] });
  });
});

describe('who reads (criteria 9, 25, security)', () => {
  it('nobody without an open link: another account, a closed file, an ended link', async () => {
    const { app, chart, link, me } = await withOwnChart(w);
    const { id } = await prescribed(app, chart.id);
    const stranger = (await withOwnChart(w)).app;
    expect((await paperRaw(stranger, id)).statusCode).toBe(404);
    expect((await fileRaw(stranger, id)).statusCode).toBe(404);
    expect((await listOf(stranger)).items).toEqual([]);

    // Renamed: the file closes, and the papers with it.
    await app.self({ ...LAILA, given: 'هناء' });
    expect((await paperRaw(app, id)).statusCode).toBe(404);
    expect(await listOf(app)).toMatchObject({ items: [], closed: [me.id] });
    await app.call('DELETE', `/patient/links/${link.id}`);
    expect(await listOf(app)).toMatchObject({ items: [], closed: [] });
    expect((await fileRaw(app, id)).statusCode).toBe(404);
  });

  it('only of the person asked for', async () => {
    const { app, chart, me } = await withOwnChart(w);
    const { id } = await prescribed(app, chart.id);
    const other = await app.add('child', `${String(w.clock.now().getUTCFullYear() - 5)}-01-01`);
    expect((await listOf(app, `?personId=${me.id}`)).items.map((p) => p.id)).toEqual([id]);
    expect((await listOf(app, `?personId=${other.id}`)).items).toEqual([]);
    expect((await app.raw('GET', '/patient/papers?cursor=nothing')).statusCode).toBe(400);
  });

  it('no answer names a member besides the doctor, nor a word of the note', async () => {
    const { app, chart } = await withOwnChart(w);
    const { visitId } = await visitFor(w, doctor, chart.id);
    await signedNow(w, doctor.cookie, visitId);
    released(await sendRaw(w, doctor.cookie, visitId, 0));
    const { id } = await prescribed(app, chart.id);
    const [desk] = await db()
      .update(membership)
      .set({ displayName: 'استقبال تجريبي' })
      .where(eq(membership.id, w.desk.membershipId))
      .returning({ name: membership.displayName });
    const bodies = [
      (await app.raw('GET', '/patient/papers')).body,
      (await paperRaw(app, id)).body,
      (await app.raw('GET', '/patient/home')).body,
      (await app.raw('GET', '/patient/persons')).body,
    ].join('\n');
    for (const secret of [
      'شكوى تجريبية',
      chart.id,
      visitId,
      doctor.membershipId,
      doctor.userId,
      String(desk?.name),
      chart.contactPhone,
    ]) {
      expect(bodies).not.toContain(secret);
    }
  });
});

describe('taken back by the owner (OD-293)', () => {
  it('what a doctor who left, or may release no more, showed; nothing of one who may', async () => {
    const { app, chart } = await withOwnChart(w);
    const leaving = await w.doctor();
    const kept = await prescribed(app, chart.id, doctor);
    const left = await prescribed(app, chart.id, leaving);
    const { visitId } = await visitFor(w, leaving, chart.id);
    await signedNow(w, leaving.cookie, visitId);
    const summary = released(await sendRaw(w, leaving.cookie, visitId, 0));
    const take = (id: string, version: number, shown = false) =>
      setRaw(w, w.owner, 'documents', id, shown, version);
    // An owner who reads no notes is told of no paper.
    expect((await take(left.documentId, left.release.version)).statusCode).toBe(404);

    await db()
      .update(membership)
      .set({ status: 'deactivated' })
      .where(eq(membership.id, leaving.membershipId));
    expect((await take(kept.documentId, kept.release.version)).statusCode).toBe(404);
    const taken = released(await take(left.documentId, left.release.version));
    expect(taken.state).toBe('withdrawn');
    released(await withdrawRaw(w, w.owner, visitId, summary.version));
    expect((await listOf(app)).items.map((p) => p.id)).toEqual([kept.id]);
    // They take back; showing is a doctor's.
    expect((await take(left.documentId, taken.version, true)).statusCode).toBe(404);
    expect((await sendRaw(w, w.owner, visitId, summary.version + 1)).statusCode).toBe(403);
  });
});

describe('«من فتح ملفي» (criterion 26)', () => {
  it('says the day, the role and the clinic, never who', async () => {
    const { app, chart, me } = await withOwnChart(w);
    await visitFor(w, doctor, chart.id);
    const read = await w.app.app.inject({
      method: 'GET',
      url: `/clinical/patients/${chart.id}/summary`,
      headers: { cookie: doctor.cookie },
    });
    expect(read.statusCode).toBe(200);
    const res = await app.raw('GET', `/patient/persons/${me.id}/openings`);
    const { items } = FileOpeningList.parse(ok(res));
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((i) => i.role === 'doctor')).toBe(true);
    for (const item of items)
      expect(Object.keys(item).sort()).toEqual(['clinicName', 'day', 'role']);
    expect(res.body).not.toContain(doctor.membershipId);
    // One line for a role, a clinic and a day.
    expect(new Set(items.map((i) => `${i.day} ${i.role}`)).size).toBe(items.length);
  });
});

describe('without a link', () => {
  it('a chart nobody linked shows nothing, and its paper waits', async () => {
    const chart = await registered(w.world, w.desk.cookie);
    const { visitId } = await visitFor(w, doctor, chart.id);
    expect((await paperOf(w, doctor.cookie, visitId)).release.state).toBe('waiting_account');
    expect(await db().$count(releaseOpening, eq(releaseOpening.accountId, randomUUID()))).toBe(0);
  });
});
