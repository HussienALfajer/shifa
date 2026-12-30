// What the clinic's archive holds (spec A-12 criteria 32–38; slice A-12-04), opened as a person would
// open it: every table of the export's decisions with the rows the database has, every link leading
// to a row that is there, the hashes of the manifest, the clinic's files as they were sent, and
// nothing of the secrets, of another clinic, or written after the start.
import { createHash, randomUUID } from 'node:crypto';
import { branch, branchPlaceCheck, exportPlan, permissionOverride, storedFile } from '@shifa/db';
import { ObjectMissingError } from '@shifa/storage';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ExportStorage } from '../../src/modules/files/index.ts';
import { typeId } from '../appointments/support.ts';
import { placeOf } from '../architecture/route-matrix.fixtures.ts';
import {
  issued,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
} from '../billing/payments-support.ts';
import { attachNow } from '../clinical/attachments-support.ts';
import { signedNow } from '../clinical/signing-support.ts';
import { inRoom, noted, saveOf, section } from '../clinical/support.ts';
import { add, ask, dentalPack, dentist, draftOf, note, wrote } from '../clinical/teeth-support.ts';
import { fileRow, sha256 } from '../files/support.ts';
import { merged } from '../patients/merge-support.ts';
import { registered } from '../patients/support.ts';
import { activeMember, type DayWorld } from '../queue/support.ts';
import { sheetsOf, valuesOf } from '../reports/xlsx-reader.ts';
import {
  ARCHIVE,
  db,
  downloaded,
  ended,
  job,
  made,
  nextDay,
  type Owner,
  pageOf,
  quick,
  startOf,
  statusOf,
} from './support.ts';
import { csvOf, type OpenEntry, openZip } from './zip-reader.ts';

const NOTE = 'ألم في الطاحنة، "منذ يومين",\nيزداد ليلاً';
const PHONE_OF_FOREIGN = '+963940000111';

let garage: TestGarage;
let w: PaymentWorld;
let owner: Owner;
let entries: Map<string, OpenEntry>;
let attachmentFile: string;
/** The visits of another clinic's dental charts. */
let foreignTeeth: string[];

const team = () => w.day.world;
const clinicId = () => w.day.clinic.clinicId;
const entry = (name: string): Buffer => {
  const found = entries.get(name);
  if (!found) throw new Error(`${name} is not in the archive`);
  return found.content;
};
const table = (name: string, from = entries) => {
  const found = from.get(`csv/${name}.csv`);
  if (!found) throw new Error(`${name} is not in the archive`);
  return csvOf(found.content);
};
interface Manifest {
  clinic: { id: string; name: string };
  entries: { path: string; bytes: number; sha256: string; rows?: number }[];
}

/** Two charts with teeth, merged and answered about: every kind of row the dental chart has. */
async function teethOf(day: DayWorld): Promise<string[]> {
  const doctor = await dentist(day);
  await dentalPack(day, true);
  const [keep, left] = [await draftOf(day, doctor), await draftOf(day, doctor)];
  const crown = add('crown', 16, 0, { status: 'planned' });
  await wrote(day, doctor.cookie, keep.visitId, crown.sent, note(26, 0, 'حساس للبارد').sent);
  await wrote(day, doctor.cookie, left.visitId, add('caries', 16, 0, { surfaces: ['O'] }).sent);
  await merged(day.world, day.owner, keep.patientId, left.patientId);
  const answer = { tooth: 16, keep: [crown.recordId] };
  await wrote(day, doctor.cookie, keep.visitId, ask('settle', randomUUID(), 16, 2, answer));
  return [keep.visitId, left.visitId];
}

beforeAll(async () => {
  garage = await startGarage();
  w = await paymentWorld(2028_01_11, { storage: garage.config });
  quick(team().app);
  owner = w.day.clinic.owner;
  await notesFor(true);
  // A chart with a signed visit, a file, an invoice and a payment.
  const { visitId, patientId } = await inRoom(w.day, w.doctor, '09:00');
  noted(await saveOf(w.day, w.doctor.cookie, visitId, [section('chief_complaint', NOTE)]));
  await signedNow(w.day, w.doctor.cookie, visitId);
  attachmentFile = (await attachNow(w.day, w.doctor.cookie, patientId)).id;
  const { invoice } = await issued(w, '09:30', [{ serviceId: w.services.implant }]);
  paid(
    await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '2000' }] }),
  );
  // A branch checked in the city it was in before.
  const [tenantId, cityId] = [clinicId(), await placeOf('city')];
  const [at] = await db().select().from(branch).where(eq(branch.tenantId, tenantId)).limit(1);
  if (!at) throw new Error('the clinic has no branch');
  const place = { address: null, landmark: null, pin: null };
  const changedAt = new Date();
  await db()
    .insert(branchPlaceCheck)
    .values({ tenantId, branchId: at.id, branchName: at.name, cityId, place, changedAt });
  await teethOf(w.day);
  // Another clinic with a dental chart of its own.
  const { cookie } = w.foreign.owner;
  foreignTeeth = await teethOf({
    ...w.day,
    clinic: w.foreign,
    owner: cookie,
    typeId: await typeId(team(), cookie, { durationMinutes: 10, bufferMinutes: 0 }),
    doctor: () => activeMember(team(), w.foreign, [{ role: 'doctor', branchId: null }]),
  });
  // Another clinic's chart, whose name and phone nobody else may read.
  await registered(team(), w.foreign.owner.cookie, { contactPhone: PHONE_OF_FOREIGN });
  const ready = await made(team(), owner);
  expect(ready.state).toBe('ready');
  entries = openZip(await downloaded(team(), owner, ready), ARCHIVE);
}, 600_000);

afterAll(async () => {
  await team().app.app.close();
  await garage.stop();
});

describe('the tables', () => {
  it('each exported table is there with the clinic’s rows, all of them', async () => {
    const { tables } = exportPlan();
    expect([...entries.keys()].filter((n) => n.startsWith('csv/')).length).toBe(tables.length);
    for (const t of tables) {
      const mine = t.tenant ? sql`tenant_id = ${clinicId()}::uuid` : null;
      if (mine === null) continue;
      const { rows } = await db().execute<{ n: string }>(
        sql`select count(*) as n from ${sql.identifier(t.name)} where ${mine}
              and (${sql.raw(t.where ?? 'true')})`,
      );
      // The export's own steps are written after its moment.
      const extra = ['audit_event', 'clinic_export', 'clinic_export_part'].includes(t.name);
      const got = table(t.name).length;
      if (extra) expect(got, t.name).toBeLessThanOrEqual(Number(rows[0]?.n));
      else expect(got, t.name).toBe(Number(rows[0]?.n));
    }
    for (const name of ['patient', 'visit', 'invoice', 'receipt', 'attachment', 'membership']) {
      expect(table(name).length, name).toBeGreaterThan(0);
    }
  });

  it('the dental chart whole, every event of every record, and nothing of another clinic’s', async () => {
    for (const name of ['tooth_event', 'tooth_merge'] as const) {
      const rows = table(name);
      const visits = new Set(table('visit').map((r) => r['id']));
      expect(
        rows.every((r) => visits.has(r['visit_id'] ?? '')),
        name,
      ).toBe(true);
      expect(
        rows.some((r) => foreignTeeth.includes(r['visit_id'] ?? '')),
        name,
      ).toBe(false);
      // The other clinic has as many in the database.
      const { rows: theirs } = await db().execute<{ n: string }>(
        sql`select count(*) as n from ${sql.identifier(name)} where ${inArray(sql`visit_id`, foreignTeeth)}`,
      );
      expect(rows.length, name).toBe(Number(theirs[0]?.n));
    }
    const said = table('tooth_event').map((r) => [r['subject'], r['kind'], r['tooth']].join(' '));
    expect(said.toSorted()).toEqual(
      [
        'tooth added 16',
        'note added 26',
        'tooth added 16',
        'settled added 16',
        'tooth ended 16',
      ].toSorted(),
    );
    expect(
      table('tooth_merge')
        .map((r) => r['kept'])
        .toSorted(),
    ).toHaveLength(2);
    expect(entry('csv/tooth_event.csv').toString('utf8')).toContain('حساس للبارد');
  });

  it('every link leads to a row of the archive', () => {
    const { tables } = exportPlan();
    const ids = new Map(
      tables.map((t) => [t.name, new Set(table(t.name).map((r) => r['id'] ?? ''))]),
    );
    let followed = 0;
    for (const t of tables) {
      const rows = table(t.name);
      for (const { name, link } of t.columns) {
        if (!link || !ids.has(link.table) || link.column !== 'id') continue;
        for (const row of rows) {
          const to = row[name];
          if (to === null || to === undefined) continue;
          followed += 1;
          expect(ids.get(link.table)?.has(to), `${t.name}.${name} → ${link.table}`).toBe(true);
        }
      }
    }
    expect(followed).toBeGreaterThan(50);
  });

  it('a note is there as it was written, quotes, commas and lines', () => {
    expect(entry('csv/visit_section.csv').toString('utf8')).toContain(NOTE.replaceAll('"', '""'));
    const text = table('visit_section').flatMap((r) => Object.values(r));
    expect(text.some((v) => v?.includes(NOTE))).toBe(true);
  });
});

describe('what is beside the tables', () => {
  it('the manifest names every file with its size, rows and SHA-256', () => {
    const { clinic, entries: files } = JSON.parse(
      entry('manifest.json').toString('utf8'),
    ) as Manifest;
    expect(clinic.id).toBe(clinicId());
    expect(files.map((f) => f.path).sort()).toEqual(
      [...entries.keys()].filter((n) => n !== 'manifest.json').sort(),
    );
    for (const { path, bytes, sha256: hash, rows } of files) {
      const content = entry(path);
      expect([content.length, sha256(content)], path).toEqual([bytes, hash]);
      if (path.startsWith('csv/')) expect(csvOf(content).length, path).toBe(rows);
    }
  });

  it('the books open and show names, not ids', () => {
    const books = [...entries.keys()].filter((n) => n.startsWith('excel/'));
    expect(books.length).toBeGreaterThanOrEqual(5);
    for (const name of books) {
      const [sheet] = sheetsOf(entry(name));
      expect(sheet?.rightToLeft, name).toBe(true);
      const cells = valuesOf(sheet).flat().join(' ');
      expect(cells, name).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/);
    }
    const all = books.flatMap((n) => valuesOf(sheetsOf(entry(n))[0])).flat();
    const [patient] = table('patient');
    expect(all.join(' ')).toContain(patient?.['family_name']);
    expect(all).toContain('زرعة');
  });

  it('the clinic’s file is the one that was sent, and the index says whose it is', async () => {
    const [line] = csvOf(entry('files/index.csv'));
    const { rows } = await db().execute<{ file_id: string }>(
      sql`select file_id::text from attachment where id = ${attachmentFile}::uuid`,
    );
    const stored = await fileRow(rows[0]?.file_id ?? '');
    const path = Object.values(line ?? {}).find((v) => v?.startsWith('files/attachments/'));
    expect(path).toBe(`files/attachments/${stored?.id ?? ''}.png`);
    expect(sha256(entry(path ?? ''))).toBe(stored?.sha256);
    expect(Object.values(line ?? {})).toContain('ورقة.png');
  });

  it('«اقرأني» and the dictionary are there, and no entry’s name says who a patient is', () => {
    expect(entry('اقرأني.txt').toString('utf8')).toContain('أين تبدأ');
    expect([...entries.keys()]).toContain('dictionary/columns.csv');
    const names = [...entries.keys()].join('\n');
    for (const p of table('patient')) expect(names).not.toContain(p['family_name'] ?? '?');
  });
});

describe('what is not', () => {
  it('no secret and nothing of another clinic', async () => {
    const { rows } = await db().execute<{ v: string }>(sql`
      select token as v from session
      union all select password from account where password is not null
      union all select secret from two_factor
      union all select encode(wrapped_key, 'hex') from stored_file
      union all select encode(wrapped_key, 'base64') from stored_file
      union all select id::text from patient where tenant_id = ${w.foreign.clinicId}::uuid
      union all select ${PHONE_OF_FOREIGN}
      union all select ${ARCHIVE}
      union all select ${w.foreign.clinicId}
      union all select id::text from membership where tenant_id = ${w.foreign.clinicId}::uuid`);
    expect(rows.length).toBeGreaterThan(8);
    for (const { name, content } of entries.values()) {
      const text = content.toString('utf8');
      for (const { v } of rows) expect(text.includes(v), `${name} holds a secret`).toBe(false);
    }
  });

  it('opens with its password alone, and a changed byte is noticed', async () => {
    const file = await tomorrows();
    expect(() => openZip(file, `${ARCHIVE}.`)).toThrow('wrong password');
    const changed = Buffer.from(file);
    changed[300] = (changed[300] ?? 0) ^ 1;
    expect(() => openZip(changed, ARCHIVE)).toThrow(/changed|password|buffer|code|bits|stored/i);
  });

  it('what is written while it is made stays out of every table', async () => {
    const storage = team().app.app.get(ExportStorage);
    const write = storage.write.bind(storage);
    let during = '';
    // The first piece is on its way: the snapshot was taken before it.
    storage.write = async (...args) => {
      if (during === '') {
        during = '…';
        during = (await registered(team(), owner.cookie)).id;
      }
      return write(...args);
    };
    try {
      const file = await tomorrows();
      const later = openZip(file, ARCHIVE);
      expect(during).toMatch(/^[0-9a-f-]{36}$/);
      expect(table('patient', later).some((p) => p['id'] === during)).toBe(false);
    } finally {
      storage.write = write;
    }
  });
});

it('a file that is gone or does not open is said so, and the rest is there', async () => {
  const storage = team().app.app.get(ExportStorage);
  const read = storage.read.bind(storage);
  storage.read = () => Promise.reject(new ObjectMissingError('test'));
  try {
    const without = openZip(await tomorrows(), ARCHIVE);
    const [line] = csvOf(without.get('files/index.csv')?.content ?? Buffer.alloc(0));
    expect(Object.values(line ?? {})).toContain('unreadable');
    expect([...without.keys()].some((n) => n.startsWith('files/attachments/'))).toBe(false);
    expect(table('patient', without).length).toBeGreaterThan(0);
    const { files } = JSON.parse(
      without.get('manifest.json')?.content.toString('utf8') ?? '{}',
    ) as { files: { copied: number; unreadable: number } };
    expect(files).toMatchObject({ copied: 0, unreadable: 1 });
  } finally {
    storage.read = read;
  }
});

describe('an owner who may not read notes', () => {
  it('takes the clinic without its clinical content, and the page says so before', async () => {
    expect((await pageOf(team(), owner.cookie)).contents).toEqual({
      clinical: true,
      hasFiles: true,
    });
    await notesFor(false);
    // The signature under a consent is the patient's as much as what they attached.
    const [attached] = await db()
      .select()
      .from(storedFile)
      .where(and(eq(storedFile.tenantId, clinicId()), eq(storedFile.purpose, 'attachment')))
      .limit(1);
    if (!attached) throw new Error('no attachment');
    const signature = randomUUID();
    await db()
      .insert(storedFile)
      .values({ ...attached, id: signature, purpose: 'consent_signature' });
    expect((await pageOf(team(), owner.cookie)).contents).toEqual({
      clinical: false,
      hasFiles: false,
    });
    const without = openZip(await tomorrows(), ARCHIVE);
    const { tables } = exportPlan();
    for (const t of tables) {
      expect(without.has(`csv/${t.name}.csv`), t.name).toBe(!t.clinical);
    }
    const all = [...without.values()].map((e) => e.content.toString('utf8')).join('\n');
    expect(all).not.toContain('ألم في الطاحنة');
    expect(without.has('csv/stored_file.csv')).toBe(true);
    expect(all).not.toContain(signature);
    expect([...without.keys()].some((n) => n.startsWith('files/attachments/'))).toBe(false);
  });
});

/** «قراءة الملاحظات السريرية» for the owner, on or off (off by default: OD-78). */
async function notesFor(on: boolean): Promise<void> {
  const [tenantId, membershipId] = [clinicId(), w.day.clinic.ownerMembershipId];
  await db().delete(permissionOverride).where(eq(permissionOverride.membershipId, membershipId));
  if (!on) return;
  await db()
    .insert(permissionOverride)
    .values({ tenantId, membershipId, key: 'clinical.notes.view', granted: true });
}

/** The archive of the next day: one a day (OD-273). */
async function tomorrows(): Promise<Buffer> {
  owner = await nextDay(team(), w.day.clinic, owner);
  const { id } = job(await startOf(team(), owner));
  await ended(team().app);
  const ready = job(await statusOf(team(), owner.cookie, id), 200);
  expect(ready.state).toBe('ready');
  const file = await downloaded(team(), owner, ready);
  const [part] = ready.parts;
  if (ready.parts.length === 1) {
    expect(createHash('sha256').update(file).digest('hex')).toBe(part?.sha256);
  }
  return file;
}
