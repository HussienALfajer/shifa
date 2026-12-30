// Spec A-08 criteria 25–27, 34–36, 43, 55, 56 (slice A-08-04, part 2; OD-261): the first print is the
// original, a paper jam's too, any other «نسخة», a cancelled document always «ملغاة»; who prints and
// who does not; «أوراق اليوم» without any content, of today and the active branch alone; the paper
// taken back; the blank sheet; documents in the timeline. One audit row for each act.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { DOCUMENT_PRINT_RULES } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { dayBounds, todayIn } from '../../src/modules/scheduling/index.ts';
import { memberWith } from '../appointments/support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member, ZONE } from '../queue/support.ts';
import { patch } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import { enableList } from './diagnoses-support.ts';
import { summary, summaryOf, timeline, timelineOf } from './history-support.ts';
import {
  cancelRaw,
  documentOf,
  freeLine,
  issuedOf,
  line,
  PARACETAMOL,
  refused,
  visitFor,
} from './prescriptions-support.ts';
import {
  blankRaw,
  blankSheet,
  fileRaw,
  moveDocument,
  paperSignals,
  printOf,
  printRaw,
  printRows,
  recovered,
  recoverRaw,
  todayRaw,
  todaysPapers,
} from './prints-support.ts';
import { clinicalAudit } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;
/** Reception with the print switch on. */
let desk: { cookie: string };
let tab: string;

beforeAll(async () => {
  w = await dayWorld(2027_04_01, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  desk = await memberWith(w.world, w.clinic, 'receptionist', [
    { key: 'clinical.documents.print', granted: true },
  ]);
  for (const m of [desk, w.world.admin]) w.cookies.add(m.cookie);
  ({ tab } = await supportTabOn(w.world, w.clinic));
  await enableList('drugs', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const SAID = 'شراب لا يعرفه إلا الطبيب';
const tenantId = () => w.clinic.clinicId;
/** A prescription issued now, on a new chart. */
async function paper(by = doctor, patient?: { givenName: string; familyName: string }) {
  const chart = patient ? (await registered(w.world, w.owner, patient)).id : undefined;
  const visit = await visitFor(w, by, chart);
  const lines = [line(PARACETAMOL), freeLine(SAID)];
  const { id, number } = await issuedOf(w, by.cookie, visit.visitId, lines);
  return { id, number, ...visit };
}
const printsLogged = async (documentId: string) =>
  (await clinicalAudit(tenantId(), 'clinical.document_printed')).filter(
    (r) => r.targetId === documentId,
  );
const codeOf = (res: Parameters<typeof refused>[0]) => {
  const { status, code } = refused(res);
  return [status, code];
};

describe('the copy rule (criterion 25)', () => {
  it('original, a jam within ten minutes, then a copy with its time', async () => {
    const { id, patientId, number } = await paper();
    const signals = await paperSignals(tenantId());
    const first = w.clock.now().toISOString();
    const original = await printOf(w, doctor.cookie, id);
    expect(original).toMatchObject({ printedAt: first, page: { mark: null, number } });
    expect(original.images).toEqual({ logo: null, signature: null, stamp: null });
    expect(await paperSignals(tenantId())).toBe(signals + 1);
    // Another member's next print is a copy at once.
    const copy = await printOf(w, assistant.cookie, id);
    expect(copy.page.mark).toEqual({
      kind: 'copy',
      printedAt: first,
      cancelledAt: null,
      withdrawnOn: null,
    });
    w.clock.advanceBy(DOCUMENT_PRINT_RULES.jamMinutes * 60_000);
    expect((await printOf(w, doctor.cookie, id)).page.mark).toBeNull();
    w.clock.advanceBy(1_000);
    const late = w.clock.now().toISOString();
    expect((await printOf(w, doctor.cookie, id)).page.mark).toMatchObject({ printedAt: late });
    const { document, prints } = await documentOf(w, doctor.cookie, id);
    expect(document.printed).toEqual({ firstAt: first, count: 4 });
    expect(prints.map((p) => p.copy)).toEqual([true, false, true, false]);
    expect(prints[0]?.byName).toBe(document.doctor.name);
    const rows = await printsLogged(id);
    expect(rows.map((r) => r.data)).toEqual(
      ['original', 'copy', 'original', 'copy'].map((mark) => ({
        patientId,
        kind: 'prescription',
        mark,
      })),
    );
  });

  it('one command is one print, and nobody else’s', async () => {
    const { id } = await paper();
    const commandId = randomUUID();
    const first = await printOf(w, doctor.cookie, id, commandId);
    expect(await printOf(w, doctor.cookie, id, commandId)).toEqual(first);
    expect(await printRows(id)).toHaveLength(1);
    expect(await printsLogged(id)).toHaveLength(1);
    const taken = [409, 'command_id_taken'];
    expect(codeOf(await printRaw(w, assistant.cookie, id, commandId))).toEqual(taken);
    expect(codeOf(await printRaw(w, doctor.cookie, (await paper()).id, commandId))).toEqual(taken);
  });

  it('cancelled while it is printed: the record and the paper say the same', async () => {
    const { id } = await paper();
    const [out] = await Promise.all([
      printOf(w, assistant.cookie, id),
      cancelRaw(w, doctor.cookie, id),
    ]);
    const [row] = await printRows(id);
    expect(out.page.mark?.kind ?? 'original').toBe(row?.mark);
    expect((await documentOf(w, doctor.cookie, id)).document.state).toBe('cancelled');
  });

  it('two at once: one original', async () => {
    const { id } = await paper();
    await Promise.all([doctor, assistant].map((m) => printOf(w, m.cookie, id)));
    expect((await printRows(id)).map((r) => r.mark).sort()).toEqual(['copy', 'original']);
  });

  it('a cancelled document says so, a print asked for before too', async () => {
    const { id } = await paper();
    const commandId = randomUUID();
    await printOf(w, doctor.cookie, id, commandId);
    const cancelledAt = w.clock.now().toISOString();
    await cancelRaw(w, doctor.cookie, id);
    const mark = { kind: 'cancelled', printedAt: null, cancelledAt, withdrawnOn: null };
    expect((await printOf(w, doctor.cookie, id, commandId)).page.mark).toEqual(mark);
    expect((await printOf(w, doctor.cookie, id)).page.mark).toEqual(mark);
    expect((await printRows(id)).map((r) => r.mark)).toEqual(['original', 'cancelled']);
  });

  it('says when a member prints too much', async () => {
    const noisy = await memberWith(w.world, w.clinic, 'assistant', []);
    const { id } = await paper();
    for (let n = 0; n < DOCUMENT_PRINT_RULES.printsPerMinute; n += 1) {
      await printRaw(w, noisy.cookie, randomUUID());
    }
    expect(codeOf(await printRaw(w, noisy.cookie, id))).toEqual([429, 'rate_limited']);
    expect(await printRows(id)).toHaveLength(0);
  });
});

describe('who prints (OD-261)', () => {
  it('its doctor also with the switch off; without the key nobody else', async () => {
    const off = [{ key: 'clinical.documents.print', granted: false }];
    const mine = (await memberWith(w.world, w.clinic, 'doctor', off)) as Member;
    const own = await paper(mine);
    expect((await documentOf(w, mine.cookie, own.id)).document.allowed).toContain('print_document');
    expect((await printOf(w, mine.cookie, own.id)).page.mark).toBeNull();
    const theirs = await paper();
    const forbidden = [403, 'forbidden'];
    expect((await documentOf(w, mine.cookie, theirs.id)).document.allowed).not.toContain(
      'print_document',
    );
    for (const cookie of [mine.cookie, w.desk.cookie, w.owner]) {
      expect(codeOf(await printRaw(w, cookie, theirs.id))).toEqual(forbidden);
      expect(codeOf(await fileRaw(w, cookie, theirs.id))).toEqual(forbidden);
      expect(codeOf(await recoverRaw(w, cookie, theirs.id))).toEqual(forbidden);
    }
    // Today's papers: closed without the key. Who only opens the offers of dental plans (B-02-02)
    // gets those alone: no prescription, listed or counted.
    expect(codeOf(await todayRaw(w, mine.cookie))).toEqual(forbidden);
    for (const cookie of [w.desk.cookie, w.owner]) {
      expect(await todaysPapers(w, cookie)).toMatchObject({ items: [], counts: { all: 0 } });
    }
    // A blank sheet too: their own alone.
    expect((await blankRaw(w, mine.cookie, mine.membershipId)).statusCode).toBe(200);
    expect(codeOf(await blankRaw(w, mine.cookie, doctor.membershipId))).toEqual(forbidden);
    // Support reads the document, is offered nothing and prints nothing.
    for (const ask of [printRaw, fileRaw, recoverRaw]) {
      expect((await ask(w, tab, theirs.id)).statusCode).toBe(403);
    }
    expect((await todayRaw(w, tab)).statusCode).toBe(403);
    expect(await printRows(theirs.id)).toHaveLength(0);
    const seen = await documentOf(w, tab, theirs.id);
    expect(seen.document.allowed).toEqual([]);
    expect((await documentOf(w, assistant.cookie, theirs.id)).document.allowed).toEqual([
      'print_document',
    ]);
  });

  it('reception: today’s papers of the active branch, not the chart', async () => {
    const { id, patientId } = await paper();
    expect((await printOf(w, desk.cookie, id)).page.mark).toBeNull();
    const url = `/clinical/documents/${id}`;
    const read = await w.world.app.app.inject({ url, headers: { cookie: desk.cookie } });
    expect(read.statusCode).toBe(403);
    expect((await fileRaw(w, desk.cookie, id)).statusCode).toBe(404);
    expect((await timelineOf(w, desk.cookie, patientId)).statusCode).toBe(403);
    // Of yesterday it is out of reach, and still printed from the chart by who reads it.
    await moveDocument(id, { issuedAt: new Date(w.clock.now().getTime() - 26 * 3_600_000) });
    const missing = [404, 'not_found'];
    expect(codeOf(await printRaw(w, desk.cookie, id))).toEqual(missing);
    expect((await printRaw(w, assistant.cookie, id)).statusCode).toBe(200);
    // Of another branch it is out of reach too.
    const elsewhere = await paper();
    const branchId = await addBranch(tenantId(), 'فرع الطباعة');
    await moveDocument(elsewhere.id, { branchId });
    expect(codeOf(await printRaw(w, desk.cookie, elsewhere.id))).toEqual(missing);
    const { items } = await todaysPapers(w, desk.cookie);
    expect(items.map((i) => i.id)).not.toEqual(
      expect.arrayContaining([expect.stringMatching(`${id}|${elsewhere.id}`)]),
    );
  });

  it('«مرضاي فقط» hides another doctor’s papers, of today too, and not from the desk', async () => {
    const { id } = await paper();
    const mine = await paper(other);
    const listedBy = async ({ cookie }: { cookie: string }) => {
      const { items, counts, doctors } = await todaysPapers(w, cookie);
      const ids = items.map((i) => i.id);
      return { theirs: ids.includes(id), own: ids.includes(mine.id), counts, doctors };
    };
    expect(await listedBy(other)).toMatchObject({ theirs: true, own: true });
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      const seen = await listedBy(other);
      expect(seen).toMatchObject({ theirs: false, own: true, counts: { all: 1 } });
      expect(seen.doctors.map((d) => d.memberId)).toEqual([other.membershipId]);
      for (const ask of [printRaw, fileRaw, recoverRaw]) {
        expect((await ask(w, other.cookie, id)).statusCode).toBe(404);
      }
      expect((await printRaw(w, other.cookie, mine.id)).statusCode).toBe(200);
      expect((await printRaw(w, doctor.cookie, id)).statusCode).toBe(200);
      expect(await listedBy(desk)).toMatchObject({ theirs: true, own: true });
      expect((await printRaw(w, desk.cookie, id)).statusCode).toBe(200);
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
  });
});

describe('«أوراق اليوم» (criteria 26, 55, 56)', () => {
  it('lists who, what, which and when; no word of the content', async () => {
    const patient = { givenName: 'سُهيلة', familyName: 'القطّان' };
    const { id, number, patientId } = await paper(doctor, patient);
    const raw = await todayRaw(w, desk.cookie, { query: 'سهيله القطان' });
    expect(raw.body).not.toContain(SAID);
    expect(raw.body.toLowerCase()).not.toContain('paracetamol');
    expect(raw.body).not.toContain(patientId);
    const { items, counts, doctors } = await todaysPapers(w, desk.cookie, {
      query: 'سهيله القطان',
    });
    const view = await documentOf(w, doctor.cookie, id);
    expect(items).toEqual([
      {
        id,
        kind: 'prescription',
        number,
        patient: {
          displayName: view.page.patient.name,
          fileNumber: view.page.patient.fileNumber,
        },
        doctorName: view.document.doctor.name,
        issuedAt: view.document.issuedAt,
        printed: false,
        cancelledAt: null,
        cancelledAfterPrint: false,
        recoveredAt: null,
      },
    ]);
    expect(counts).toEqual({ all: 1, waiting: 1, printed: 0, cancelled: 0 });
    expect(doctors.map((d) => d.memberId)).toContain(doctor.membershipId);
    const byNumber = { query: String(view.page.patient.fileNumber) };
    expect((await todaysPapers(w, desk.cookie, byNumber)).items.map((i) => i.id)).toContain(id);
    expect((await todaysPapers(w, desk.cookie, { query: 'لا أحد' })).items).toEqual([]);
  });

  it('the day is the branch’s, not the server’s', async () => {
    const [early, late] = [await paper(), await paper()];
    // Its midnight is noon where the server counts: both papers are of one day there.
    const away = 'Pacific/Tarawa';
    const { start } = dayBounds(todayIn(away, w.clock), away);
    const halfAnHour = 1_800_000;
    await moveDocument(early.id, { issuedAt: new Date(start.getTime() + halfAnHour) });
    await moveDocument(late.id, { issuedAt: new Date(start.getTime() - halfAnHour) });
    const url = `/branches/${w.clinic.branchId}`;
    expect((await patch(w.world.app, url, { timeZone: away }, w.owner)).statusCode).toBe(200);
    try {
      const ids = (await todaysPapers(w, desk.cookie)).items.map((i) => i.id);
      expect([ids.includes(early.id), ids.includes(late.id)]).toEqual([true, false]);
      expect((await printRaw(w, desk.cookie, early.id)).statusCode).toBe(200);
      expect((await printRaw(w, desk.cookie, late.id)).statusCode).toBe(404);
    } finally {
      await patch(w.world.app, url, { timeZone: ZONE }, w.owner);
      for (const { id } of [early, late]) await moveDocument(id, { issuedAt: new Date(0) });
    }
  });

  it('filters by doctor and state, counting whatever the state', async () => {
    const waiting = await paper(other);
    const done = await paper(other);
    await printOf(w, desk.cookie, done.id);
    const doctorId = other.membershipId;
    const all = await todaysPapers(w, desk.cookie, { doctorId });
    expect(all.items.slice(0, 2).map((i) => i.id)).toEqual([done.id, waiting.id]);
    const still = await todaysPapers(w, desk.cookie, { doctorId, state: 'waiting' });
    expect(still.items.map((i) => i.id)).toContain(waiting.id);
    expect(still.items.map((i) => i.id)).not.toContain(done.id);
    expect(still.counts).toEqual(all.counts);
  });

  it('a paper cancelled after it was printed comes first until it is taken back', async () => {
    const out = await paper();
    await printOf(w, desk.cookie, out.id);
    await cancelRaw(w, doctor.cookie, out.id);
    await paper();
    const { items } = await todaysPapers(w, desk.cookie);
    const wanted = items.map((i) => i.cancelledAfterPrint && i.recoveredAt === null);
    expect(wanted.lastIndexOf(true)).toBe(wanted.filter(Boolean).length - 1);
    expect(items.filter((_, n) => wanted[n]).map((i) => i.id)).toContain(out.id);
    const commandId = randomUUID();
    const back = recovered(await recoverRaw(w, desk.cookie, out.id, commandId));
    expect(back.recoveredAt).toBe(w.clock.now().toISOString());
    expect(recovered(await recoverRaw(w, desk.cookie, out.id, commandId))).toEqual(back);
    // Another member says it too: once is enough.
    expect(recovered(await recoverRaw(w, assistant.cookie, out.id))).toEqual(back);
    const rows = (await clinicalAudit(tenantId(), 'clinical.document_recovered')).filter(
      (r) => r.targetId === out.id,
    );
    expect(rows.map((r) => r.data)).toEqual([{ patientId: out.patientId, version: 3 }]);
    const after = (await todaysPapers(w, desk.cookie)).items;
    expect(after.findIndex((i) => i.id === out.id)).toBeGreaterThanOrEqual(
      wanted.filter(Boolean).length - 1,
    );
  });

  it('nothing to take back unless it was cancelled after a print', async () => {
    const { id } = await paper();
    const refusal = [409, 'not_cancelled'];
    await printOf(w, desk.cookie, id);
    expect(codeOf(await recoverRaw(w, desk.cookie, id))).toEqual(refusal);
    const unprinted = await paper();
    await cancelRaw(w, doctor.cookie, unprinted.id);
    expect(codeOf(await recoverRaw(w, desk.cookie, unprinted.id))).toEqual(refusal);
    // «ملغاة» was on the only paper that came out.
    await printOf(w, desk.cookie, unprinted.id);
    expect(codeOf(await recoverRaw(w, desk.cookie, unprinted.id))).toEqual(refusal);
  });
});

describe('the blank sheet (criterion 27)', () => {
  it('the letterhead and the doctor; no patient, no signature', async () => {
    const sheet = blankSheet(await blankRaw(w, desk.cookie, doctor.membershipId));
    expect(sheet.clinic.name.length).toBeGreaterThan(0);
    expect(sheet.logo).toBeNull();
    expect(sheet.doctor.name.length).toBeGreaterThan(0);
    expect(Object.keys(sheet).sort()).toEqual(['clinic', 'doctor', 'layout', 'logo']);
    expect((await blankRaw(w, doctor.cookie, other.membershipId)).statusCode).toBe(200);
    for (const cookie of [w.desk.cookie, w.owner, tab]) {
      expect((await blankRaw(w, cookie, doctor.membershipId)).statusCode).toBe(403);
    }
    expect((await blankRaw(w, desk.cookie, assistant.membershipId)).statusCode).toBe(404);
  });
});

describe('documents in the chart (criterion 34)', () => {
  it('the timeline shows and filters them; a medication names its prescription', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const taken = line(PARACETAMOL);
    const { id } = await issuedOf(w, doctor.cookie, visitId, [taken], {
      medicationLineIds: [taken.id],
    });
    const page = async (query = '', cookie = doctor.cookie) =>
      timeline(await timelineOf(w, cookie, patientId, query)).items;
    const all = await page();
    expect(all.map((i) => i.kind).sort()).toEqual(['document', 'visit']);
    const own = all.find((i) => i.kind === 'document');
    const drugs = ['Paracetamol 1 g'];
    expect(own).toMatchObject({ visit: null, attachment: null, document: { id }, drugs });
    expect(all.find((i) => i.kind === 'visit')?.drugs).toEqual([]);
    expect(own?.document?.allowed).toContain('cancel_document');
    expect((await page('?type=prescriptions')).map((i) => i.document?.id)).toEqual([id]);
    expect(await page('?type=reports')).toEqual([]);
    expect((await page('?type=visits')).map((i) => i.kind)).toEqual(['visit']);
    expect(await page('?type=files')).toEqual([]);
    expect(await page(`?type=prescriptions&doctorId=${other.membershipId}`)).toEqual([]);
    const { medications } = summary(await summaryOf(w, doctor.cookie, patientId));
    expect(medications.map((m) => m.documentId)).toEqual([id]);
  });
});

// Last: it moves the clock past what a support session waits.
describe('a print asked for again', () => {
  it('opens no original once the paper jam is over; asked for anew, it is a copy', async () => {
    const { id } = await paper();
    const commandId = randomUUID();
    await printOf(w, doctor.cookie, id, commandId);
    w.clock.advanceBy(DOCUMENT_PRINT_RULES.jamMinutes * 60_000 + 1);
    const again = await printRaw(w, doctor.cookie, id, commandId);
    expect(codeOf(again)).toEqual([409, 'command_id_taken']);
    expect((await printOf(w, doctor.cookie, id)).page.mark?.kind).toBe('copy');
  });
});
