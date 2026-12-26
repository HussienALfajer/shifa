// Spec A-07 criteria 22, 24, 28, 29, 31, 46, Permissions (slice A-07-09): reception sees what it
// attached and opens nothing; the owner's switch off and accounting are refused; "my patients only"
// and another clinic answer 404; a file is opened by a link of its reader with one audit row, its
// small picture shown beside the gallery's; a support session reads and changes nothing; a merge
// moves the files, hidden ones too; the chart's channel tells of each change by ids alone.
import { randomUUID } from 'node:crypto';
import { RealtimeToken } from '@shifa/contracts';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { merged, previewed } from '../patients/merge-support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, get, type Member } from '../queue/support.ts';
import { outboxOf, staffChannel } from '../realtime/support.ts';
import { errorOf } from '../scheduling/support.ts';
import {
  attached,
  attachNow,
  attachOf,
  changeOf,
  context,
  contextOf,
  fileFor,
  gallery,
  galleryOf,
  hideOf,
  kept,
  linked,
  linkOf,
  restoreOf,
  thumbnailOf,
} from './attachments-support.ts';
import { aged, signedNow } from './signing-support.ts';
import { clinicalAudit, openOf, visited } from './support.ts';

let garage: TestGarage;
let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2026_12_95, {
    storage: garage.config,
    realtime: {
      config: {
        apiUrl: 'http://127.0.0.1:9',
        apiKey: 'test-only-api-key',
        tokenSecret: 'test-only-token-secret-of-32-characters',
        wsPath: '/connection/websocket',
      },
    },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

/** An id no attachment has. */
const missingId = '019b0000-0000-7000-8000-000000000001';
const tenantId = () => w.clinic.clinicId;
const newChart = () => chartId(w.world, w.clinic);
const open = async (patientId: string) =>
  visited(
    await openOf(w, doctor.cookie, {
      patientId,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
const list = async (cookie: string, chart: string) => gallery(await galleryOf(w, cookie, chart));
const reads = (chart: string) =>
  clinicalAudit(tenantId(), 'clinical.chart_viewed').then((rows) =>
    rows.filter((r) => r.targetId === chart),
  );
/** Every way to one attachment. */
const reachAll = async (cookie: string, id: string) => [
  await thumbnailOf(w, cookie, id),
  await linkOf(w, cookie, id),
  await changeOf(w, cookie, id, { expectVersion: 1, type: 'photo' }),
  await hideOf(w, cookie, id),
  await restoreOf(w, cookie, id),
];

describe('reception', () => {
  it('sees what it attached, with no visit, and opens no file', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const theirs = await attachNow(w, doctor.cookie, chart);
    const mine = await attachNow(w, w.desk.cookie, chart, { visitId: visit.id });
    const body = await list(w.desk.cookie, chart);
    expect(body.items.map((a) => [a.id, a.visitId])).toEqual([[mine.id, null]]);
    expect([body.hiddenCount, body.allowed]).toEqual([null, ['attach']]);
    expect((await list(doctor.cookie, chart)).items).toHaveLength(2);
    for (const id of [mine.id, theirs.id]) {
      for (const res of [
        await thumbnailOf(w, w.desk.cookie, id),
        await linkOf(w, w.desk.cookie, id),
      ]) {
        expect([res.statusCode, errorOf(res).code]).toEqual([403, 'forbidden']);
      }
    }
    const change = await changeOf(w, w.desk.cookie, theirs.id, { expectVersion: 1, type: 'photo' });
    expect(change.statusCode).toBe(404);
    expect((await hideOf(w, w.desk.cookie, theirs.id)).statusCode).toBe(404);
  });

  it('is not told that the visit was signed', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    await signedNow(w, doctor.cookie, visit.id);
    const mine = await attachNow(w, w.desk.cookie, chart, { visitId: visit.id });
    expect([mine.visitId, mine.afterSigning]).toEqual([null, false]);
    expect((await list(w.desk.cookie, chart)).items[0]?.afterSigning).toBe(false);
    expect((await list(doctor.cookie, chart)).items[0]).toMatchObject({
      visitId: visit.id,
      afterSigning: true,
    });
  });

  it('is offered today’s visit alone, and links to no other', async () => {
    const chart = await newChart();
    const earlier: string[] = [];
    for (const days of [2, 3, 4, 5, 6, 7]) {
      const { id } = await open(chart);
      await aged(id, days * 24);
      earlier.push(id);
    }
    const today = await open(chart);
    const offered = async (cookie: string) =>
      context(await contextOf(w, cookie, chart)).visits.map((v) => v.id);
    expect(await offered(w.desk.cookie)).toEqual([today.id]);
    // A doctor: the last five too.
    expect(await offered(doctor.cookie)).toEqual([today.id, ...earlier.slice(0, 5)]);
    const old = earlier[0] ?? '';
    const fileId = await fileFor(w, w.desk.cookie, chart);
    const refused = await attachOf(w, w.desk.cookie, chart, { fileId, visitId: old });
    expect([refused.statusCode, errorOf(refused).code]).toEqual([404, 'not_found']);
    const mine = attached(await attachOf(w, w.desk.cookie, chart, { fileId, visitId: today.id }));
    const change = { expectVersion: 1, visitId: old };
    expect((await changeOf(w, w.desk.cookie, mine.id, change)).statusCode).toBe(404);
    expect(attached(await changeOf(w, doctor.cookie, mine.id, change)).visitId).toBe(old);
  });
});

describe('who is refused', () => {
  it('accounting, the owner with their switch off (told so), another clinic', async () => {
    const chart = await newChart();
    const mine = await attachNow(w, doctor.cookie, chart);
    const accountant = await w.member('accountant');
    const refused = await galleryOf(w, accountant.cookie, chart);
    expect(refused.statusCode).toBe(403);
    expect(errorOf(refused)).not.toHaveProperty('accessReason');
    const owner = await galleryOf(w, w.owner, chart);
    expect(owner.statusCode).toBe(403);
    expect(errorOf(owner)).toMatchObject({ accessReason: 'clinical_toggle_off' });
    const foreign = await w.world.clinic();
    for (const res of [
      ...(await reachAll(foreign.owner.cookie, mine.id)).slice(2),
      await galleryOf(w, foreign.owner.cookie, chart),
    ]) {
      expect([403, 404]).toContain(res.statusCode);
      expect(res.body).not.toContain(mine.id);
    }
    // Refused before the look-up: the same for an id that is not there.
    for (const id of [mine.id, missingId]) {
      for (const res of (await reachAll(accountant.cookie, id)).slice(2)) {
        expect([res.statusCode, errorOf(res).code]).toEqual([403, 'forbidden']);
      }
    }
    expect(await kept(mine.id)).toMatchObject({ version: 1, hiddenAt: null });
  });

  it('a doctor of «مرضاي فقط» who does not treat the patient: 404', async () => {
    const chart = await newChart();
    await open(chart);
    const mine = await attachNow(w, doctor.cookie, chart);
    const fileId = await fileFor(w, other.cookie, chart);
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      for (const res of [
        await galleryOf(w, other.cookie, chart),
        await contextOf(w, other.cookie, chart),
        await attachOf(w, other.cookie, chart, { fileId, visitId: null }),
        ...(await reachAll(other.cookie, mine.id)),
      ]) {
        expect(res.statusCode).toBe(404);
      }
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
  });
});

describe('opening', () => {
  it('gives its reader a link and writes one row; the gallery writes the other', async () => {
    const chart = await newChart();
    const mine = await attachNow(w, doctor.cookie, chart);
    await list(assistant.cookie, chart);
    expect((await reads(chart)).map((r) => [r.actorId, r.data])).toEqual([
      [
        assistant.userId,
        { part: 'attachments', roles: ['assistant'], branchId: w.clinic.branchId },
      ],
    ]);
    const small = await thumbnailOf(w, assistant.cookie, mine.id);
    expect(small.statusCode).toBe(200);
    expect(small.headers).toMatchObject({
      'content-type': 'image/jpeg',
      // Nothing of a patient is left on a shared computer's disk.
      'cache-control': 'no-store',
    });
    expect(small.rawPayload.length).toBeGreaterThan(0);
    const { url } = linked(await linkOf(w, assistant.cookie, mine.id));
    expect((await get(w.world.app, url, assistant.cookie)).headers['content-type']).toBe(
      'image/png',
    );
    expect((await get(w.world.app, url, doctor.cookie)).statusCode).toBe(404);
    const opened = (await clinicalAudit(tenantId(), 'clinical.attachment_opened')).filter(
      (r) => r.targetId === chart,
    );
    expect(opened.map((r) => [r.actorId, r.data])).toEqual([
      [
        assistant.userId,
        { attachmentId: mine.id, roles: ['assistant'], branchId: w.clinic.branchId },
      ],
    ]);
    expect(await reads(chart)).toHaveLength(1);
  });

  it('a write with nothing to write is a read, and has its row', async () => {
    const chart = await newChart();
    await open(chart);
    const mine = await attachNow(w, doctor.cookie, chart);
    attached(await changeOf(w, doctor.cookie, mine.id, { expectVersion: 1 }));
    attached(await restoreOf(w, assistant.cookie, mine.id));
    attached(await hideOf(w, doctor.cookie, mine.id));
    expect(await reads(chart)).toHaveLength(2);
    attached(await hideOf(w, doctor.cookie, mine.id));
    expect((await reads(chart)).map((r) => r.actorId)).toEqual([
      doctor.userId,
      assistant.userId,
      doctor.userId,
    ]);
  });

  it('answers 404 for a hidden one, and for the small picture of a PDF', async () => {
    const chart = await newChart();
    const fileId = await fileFor(w, doctor.cookie, chart, 'pdf');
    const paper = attached(await attachOf(w, doctor.cookie, chart, { fileId, visitId: null }));
    expect((await thumbnailOf(w, doctor.cookie, paper.id)).statusCode).toBe(404);
    linked(await linkOf(w, doctor.cookie, paper.id));
    attached(await hideOf(w, doctor.cookie, paper.id));
    expect((await linkOf(w, doctor.cookie, paper.id)).statusCode).toBe(404);
    const change = await changeOf(w, doctor.cookie, paper.id, { expectVersion: 2, type: 'other' });
    expect(change.statusCode).toBe(404);
  });
});

describe('a support session', () => {
  it('reads the gallery, audited with its grant, and changes or opens nothing', async () => {
    const chart = await newChart();
    const mine = await attachNow(w, doctor.cookie, chart);
    const { grantId, tab } = await supportTabOn(w.world, w.clinic);
    const body = await list(tab, chart);
    expect(body.items.map((a) => [a.id, a.allowed])).toEqual([[mine.id, []]]);
    expect(body.allowed).not.toContain('attach');
    expect((await reads(chart)).at(-1)?.data).toMatchObject({ part: 'attachments', grantId });
    expect((await thumbnailOf(w, tab, mine.id)).statusCode).toBe(200);
    for (const res of (await reachAll(tab, mine.id)).slice(1)) {
      expect([res.statusCode, errorOf(res).code]).toEqual([403, 'support_read_only']);
    }
    // Nor is it shown what was hidden (OD-250).
    attached(await hideOf(w, doctor.cookie, mine.id));
    expect(await list(tab, chart)).toMatchObject({ items: [], hiddenCount: null });
    expect((await galleryOf(w, tab, chart, '?includeHidden=true')).statusCode).toBe(400);
    expect((await thumbnailOf(w, tab, mine.id)).statusCode).toBe(404);
  });
});

describe('a chart merge', () => {
  it('counts and moves the files, hidden ones too, with the file they came from', async () => {
    const [keep, left] = [await registered(w.world, w.owner), await registered(w.world, w.owner)];
    const visit = await open(left.id);
    const shown = await attachNow(w, doctor.cookie, left.id, { visitId: visit.id });
    const hidden = await attachNow(w, doctor.cookie, left.id);
    attached(await hideOf(w, doctor.cookie, hidden.id));
    const waiting = await fileFor(w, doctor.cookie, left.id);
    const preview = await previewed(w.world, w.owner, keep.id, left.id, keep.id);
    expect(preview.clinicalCounts.attachments).toBe(2);
    await merged(w.world, w.owner, keep.id, left.id);
    // A gallery open on either chart is told.
    const told = (await outboxOf(tenantId())).map((s) => s.channel);
    for (const id of [keep.id, left.id]) expect(told).toContain(`clinical:${tenantId()}:${id}`);
    // The old chart's id leads to the kept one's.
    for (const id of [keep.id, left.id]) {
      const { items } = await list(doctor.cookie, id);
      expect(items.map((a) => [a.id, a.visitId, a.fromFileNumber, a.version])).toEqual([
        [shown.id, visit.id, left.fileNumber, 2],
      ]);
    }
    expect(await kept(hidden.id)).toMatchObject({ patientId: keep.id, fromPatientId: left.id });
    // A file that waited on a device names the old chart, and lands on the kept one; so does its
    // command when the answer was lost (audit PAT-08).
    const sent = { commandId: randomUUID(), fileId: waiting, visitId: null };
    const late = attached(await attachOf(w, doctor.cookie, left.id, sent));
    expect(await kept(late.id)).toMatchObject({ patientId: keep.id, fromPatientId: null });
    expect(attached(await attachOf(w, doctor.cookie, left.id, sent))).toEqual(late);
    expect((await list(doctor.cookie, keep.id)).items).toHaveLength(2);
    const rows = await clinicalAudit(tenantId(), 'clinical.attachment_moved');
    expect(rows.filter((r) => r.targetId === shown.id).map((r) => r.data)).toEqual([
      { patientId: keep.id, fromPatientId: left.id },
    ]);
  });

  // The merged chart has no visit any more: under «مرضاي فقط» it is nobody's patient.
  it('leads a doctor of «مرضاي فقط» to the kept chart when that one is theirs', async () => {
    const [keep, left, stranger] = [await newChart(), await newChart(), await newChart()];
    await open(left);
    const mine = await fileFor(w, doctor.cookie, left);
    const theirs = await fileFor(w, other.cookie, left);
    await merged(w.world, w.owner, keep, left);
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      const sent = { commandId: randomUUID(), fileId: mine, visitId: null };
      const late = attached(await attachOf(w, doctor.cookie, left, sent));
      expect(await kept(late.id)).toMatchObject({ patientId: keep, fromPatientId: null });
      expect(attached(await attachOf(w, doctor.cookie, left, sent))).toEqual(late);
      // The kept chart decides: whoever does not treat its patient learns nothing of either.
      for (const chart of [left, keep, stranger]) {
        const res = await attachOf(w, other.cookie, chart, { fileId: theirs, visitId: null });
        expect(res.statusCode).toBe(404);
      }
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
  });

  it('and an attaching at the same moment both finish', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    const mine = await attachNow(w, doctor.cookie, left);
    const fileId = await fileFor(w, doctor.cookie, left);
    const [res, change] = await Promise.all([
      attachOf(w, doctor.cookie, left, { fileId, visitId: null }),
      changeOf(w, doctor.cookie, mine.id, { expectVersion: 1, type: 'photo' }),
      merged(w.world, w.owner, keep, left),
    ]);
    expect([200, 409]).toContain(res.statusCode);
    expect([200, 409]).toContain(change.statusCode);
    const { items } = await list(doctor.cookie, keep);
    expect(items).toHaveLength(res.statusCode === 200 ? 2 : 1);
  });
});

describe('the chart’s channel', () => {
  const channelsOf = async (cookie: string, chart: string) => {
    const res = await get(w.world.app, `/realtime/token?chartIds=${chart}`, cookie);
    if (res.statusCode !== 200) throw new Error(`token: ${res.body}`);
    return RealtimeToken.parse(res.json()).channels;
  };

  it('is for who reads the record, and tells of a change by ids alone', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const branch = staffChannel(tenantId(), w.clinic.branchId);
    const channel = `clinical:${tenantId()}:${chart}`;
    // Every member also holds the channel of their own membership (A-09-02).
    const own: unknown = expect.stringMatching(new RegExp(`^member:${tenantId()}:[0-9a-f-]{36}$`));
    expect(await channelsOf(doctor.cookie, chart)).toEqual([branch, channel, own]);
    expect(await channelsOf(w.desk.cookie, chart)).toEqual([branch, own]);
    const foreign = await w.world.clinic();
    expect(await channelsOf(foreign.owner.cookie, chart)).not.toContain(channel);
    const mine = await attachNow(w, doctor.cookie, chart, { visitId: visit.id });
    attached(await hideOf(w, doctor.cookie, mine.id));
    const told = (await outboxOf(tenantId())).filter(
      (s) => (s.payload as { patientId?: string }).patientId === chart,
    );
    const visitChannel = `clinical:${tenantId()}:${visit.id}`;
    expect(told.map((s) => s.channel).sort()).toEqual(
      [channel, channel, visitChannel, visitChannel].sort(),
    );
    for (const { payload } of told) {
      expect(payload).toEqual({ kind: 'clinical.attachment', patientId: chart });
    }
  });
});
