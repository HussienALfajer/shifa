// Spec B-01b criteria 3, 5, 17 (slice B-01-06): a photo belongs to its teeth, named by who reads the
// notes; a section of the note says which tooth records its words name, and what a doctor typed is
// never changed by it.

import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import {
  attachNow,
  attachOf,
  changeOf,
  fileFor,
  gallery,
  galleryOf,
  kept,
} from './attachments-support.ts';
import { refused } from './prescriptions-support.ts';
import { signedNow } from './signing-support.ts';
import {
  clinicalAudit,
  noted,
  revisionsOf,
  type SectionInput,
  saveOf,
  section,
  sectionRows,
  visited,
  visitOf,
} from './support.ts';
import {
  add,
  dentalPack,
  dentist,
  draftOf,
  mouth,
  mouthOf,
  writeOf,
  written,
} from './teeth-support.ts';

let garage: TestGarage;
let w: DayWorld;
let doctor: Member;
/** Reception that attaches papers and reads no note. */
let desk: { cookie: string };

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2028_04_03, { storage: garage.config });
  doctor = await dentist(w);
  await dentalPack(w, true);
  desk = w.desk;
}, 240_000);
afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

describe('a photo and its teeth', () => {
  it('is named at the upload and later, sorted, and listed on the chart', async () => {
    const { patientId, visitId } = await draftOf(w, doctor);
    const photo = await attachNow(w, doctor.cookie, patientId, { visitId, teeth: [46, 11] });
    expect(photo.teeth).toEqual([11, 46]);
    const plain = await attachNow(w, doctor.cookie, patientId);
    expect(plain.teeth).toEqual([]);
    expect(
      (await changeOf(w, doctor.cookie, plain.id, { teeth: [75], expectVersion: 1 })).json(),
    ).toMatchObject({
      teeth: [75],
    });
    const { items } = gallery(await galleryOf(w, doctor.cookie, patientId));
    expect(new Map(items.map((a) => [a.id, a.teeth]))).toEqual(
      new Map([
        [photo.id, [11, 46]],
        [plain.id, [75]],
      ]),
    );
    const chart = mouth(await mouthOf(w, doctor.cookie, patientId, visitId));
    expect(chart.photos.map((p) => [p.id, p.teeth]).toSorted()).toEqual(
      [
        [photo.id, [11, 46]],
        [plain.id, [75]],
      ].toSorted(),
    );
    // Taken off again, it is on the chart no more.
    await changeOf(w, doctor.cookie, plain.id, { teeth: [], expectVersion: 2 });
    expect(mouth(await mouthOf(w, doctor.cookie, patientId)).photos.map((p) => p.id)).toEqual([
      photo.id,
    ]);
    // The audit says that teeth were named, never which.
    const rows = await clinicalAudit(w.clinic.clinicId);
    const mine = rows.filter((r) => [photo.id, plain.id].includes(r.targetId ?? ''));
    expect(mine.length).toBeGreaterThan(1);
    expect(JSON.stringify(mine.map((r) => r.data))).not.toMatch(/\b(11|46|75)\b/);
  });

  it('refuses a tooth that is none, and one named twice', async () => {
    const { patientId } = await draftOf(w, doctor);
    const fileId = await fileFor(w, doctor.cookie, patientId);
    const attach = (teeth: number[]) =>
      attachOf(w, doctor.cookie, patientId, { fileId, visitId: null, teeth });
    expect(refused(await attach([19]))).toMatchObject({ status: 400, reason: 'unknown_tooth' });
    expect((await attach([11, 11])).statusCode).toBe(400);
  });

  it('who does not read the notes names none and is told of none', async () => {
    const { patientId } = await draftOf(w, doctor);
    const photo = await attachNow(w, doctor.cookie, patientId, { teeth: [46] });
    const { items } = gallery(await galleryOf(w, desk.cookie, patientId));
    const seen = items.find((a) => a.id === photo.id);
    if (seen) expect(seen.teeth).toEqual([]);
    const fileId = await fileFor(w, desk.cookie, patientId);
    const sent = await attachOf(w, desk.cookie, patientId, { fileId, visitId: null, teeth: [46] });
    expect(refused(sent)).toMatchObject({ status: 400, reason: 'teeth_not_allowed' });
    const own = await attachNow(w, desk.cookie, patientId);
    const change = await changeOf(w, desk.cookie, own.id, { teeth: [46], expectVersion: 1 });
    expect(refused(change)).toMatchObject({ status: 400, reason: 'teeth_not_allowed' });
    expect((await kept(own.id))?.teeth).toEqual([]);
  });
});

describe('the tooth records a section names', () => {
  const EXAM = 'examination';
  /** A draft with two records, and saving its examination. */
  async function drafted() {
    const { visitId, patientId } = await draftOf(w, doctor);
    const [one, two] = [add('crown', 21), add('watch', 11)];
    written(await writeOf(w, doctor.cookie, visitId, [one.sent, two.sent]));
    const named = (r: { recordId: string }, version = 1) => ({ recordId: r.recordId, version });
    let version = 0;
    const save = async (text: string, extra: Partial<SectionInput> = {}) => {
      const res = noted(
        await saveOf(w, doctor.cookie, visitId, [{ ...section(EXAM, text, version), ...extra }]),
      );
      version = res.sections[0]?.version ?? version;
      return res;
    };
    const held = async () => visited(await visitOf(w, doctor.cookie, visitId)).dentalInNote;
    return { visitId, patientId, one: named(one), two: named(two), save, held, named };
  }

  it('are kept with it and told to the visit; typing on keeps them, writing over clears them', async () => {
    const { visitId, one, two, save, held } = await drafted();
    await save('21: تاج.', { dentalRecords: [one] });
    expect(await held()).toEqual([{ ...one, linkId: EXAM }]);
    await save('21: تاج. والمريض مرتاح');
    expect(await held()).toEqual([{ ...one, linkId: EXAM }]);
    await save('21: تاج. والمريض مرتاح\n11: للمراقبة.', { dentalRecords: [one, two] });
    expect(await held()).toHaveLength(2);
    await save('كتبته من جديد');
    expect(await held()).toEqual([]);
    // What was typed is as typed, and what it replaced is kept.
    const [row] = (await sectionRows(visitId)).filter((r) => r.linkId === EXAM);
    expect(row?.text).toBe('كتبته من جديد');
    expect((await revisionsOf(visitId)).map((r) => r.text)).toEqual([
      '21: تاج. والمريض مرتاح\n11: للمراقبة.',
    ]);
  });

  it('are saved alone, without touching the text; the same again writes nothing', async () => {
    const { visitId, one, save, held } = await drafted();
    const first = await save('كلام الطبيب');
    const second = await save('كلام الطبيب', { dentalRecords: [one] });
    expect(second.sections[0]?.version).toBe((first.sections[0]?.version ?? 0) + 1);
    expect(await held()).toEqual([{ ...one, linkId: EXAM }]);
    const third = await save('كلام الطبيب', { dentalRecords: [one] });
    expect(third.sections[0]?.version).toBe(second.sections[0]?.version);
    expect(await revisionsOf(visitId)).toEqual([]);
  });

  it('a conflict writes neither and answers what the server holds of both', async () => {
    const { visitId, one, two, save, held } = await drafted();
    await save('من شاشة أولى', { dentalRecords: [one] });
    const stale = { ...section(EXAM, 'من شاشة ثانية', 0), dentalRecords: [two] };
    const res = await saveOf(w, doctor.cookie, visitId, [stale]);
    expect(refused(res)).toMatchObject({ status: 409, code: 'stale_visit' });
    expect(res.body).toContain(one.recordId);
    expect(res.body).toContain('من شاشة أولى');
    expect(await held()).toEqual([{ ...one, linkId: EXAM }]);
  });

  it('stay with the signed note, which takes none after', async () => {
    const { visitId, one, two, save, held } = await drafted();
    await save('21: تاج.', { dentalRecords: [one] });
    await signedNow(w, doctor.cookie, visitId);
    const late = { ...section(EXAM, '21: تاج.', 1), dentalRecords: [two] };
    const res = await saveOf(w, doctor.cookie, visitId, [late]);
    expect(refused(res)).toMatchObject({ status: 409, code: 'visit_signed' });
    expect(await held()).toEqual([{ ...one, linkId: EXAM }]);
  });
});
