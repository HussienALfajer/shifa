// A-07 criterion 23 and "Money, abuse and privacy" (slice A-07-08) against a real Garage: an upload
// goes on after a cut and answers the same however often it is asked; the content decides, not the
// name or the declared type; size, day and rate limits; a file's name is kept sealed; an upload past its time is over and its data removed.
import { randomUUID } from 'node:crypto';
import { FILE_RULES } from '@shifa/contracts';
import { auditEvent, storedFile, uploadSession } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { StorageUnavailableError, type StoredFileParts } from '@shifa/storage';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ClinicStorage } from '../../src/modules/files/clinic-storage.ts';
import { UPLOAD_LIMITS } from '../../src/modules/files/upload-store.ts';
import { chartId } from '../appointments/support.ts';
import { archive, registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import {
  cancelOf,
  chunkOf,
  cleaned,
  commitOf,
  committed,
  type FileInput,
  fileRow,
  lapse,
  largePng,
  objectCount,
  pdf,
  png,
  sent,
  sessionRow,
  sha256,
  started,
  startOf,
  statusOf,
  upload,
  uploadedFile,
} from './support.ts';

const NAME = 'صورة أشعة سمية 0933.png';
const CHUNK = FILE_RULES.chunkBytes;

let garage: TestGarage;
let w: DayWorld;
let app: TestApp;
let doctor: Member;
let patientId: string;
let photo: FileInput;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2026_12_98, { storage: garage.config });
  app = w.world.app;
  doctor = await w.member('doctor');
  patientId = await chartId(w.world, w.clinic);
  photo = { bytes: await png(), mime: 'image/png', patientId, fileName: NAME };
}, 240_000);

afterAll(async () => {
  await app.app.close();
  await garage.stop();
});

const db = () => superuserDb(workerDatabaseName());
const newChart = () => chartId(w.world, w.clinic);

describe('an upload', () => {
  it('goes on after a cut from the offset the server is at', async () => {
    const bytes = await largePng();
    expect(bytes.length).toBeGreaterThan(2 * CHUNK);
    const res = await startOf(app, doctor.cookie, { ...photo, bytes });
    const { uploadId, ...rest } = upload(res);
    expect(rest).toMatchObject({ size: bytes.length, chunkSize: CHUNK, offset: 0 });
    await sent(app, doctor.cookie, uploadId, bytes.subarray(0, CHUNK));
    // The answer of the first chunk was lost: the client sends it again and learns where to go on.
    const again = await chunkOf(app, doctor.cookie, uploadId, 0, bytes.subarray(0, CHUNK));
    expect(again.statusCode).toBe(409);
    expect(errorOf(again)).toMatchObject({ code: 'offset_mismatch', offset: CHUNK });
    const { offset } = upload(await statusOf(app, doctor.cookie, uploadId));
    expect(offset).toBe(CHUNK);
    // Not whole yet: a commit says what is missing.
    const early = await commitOf(app, doctor.cookie, uploadId);
    expect([early.statusCode, errorOf(early)]).toMatchObject([
      409,
      { code: 'offset_mismatch', offset: CHUNK },
    ]);
    await sent(app, doctor.cookie, uploadId, bytes, offset);
    const file = uploadedFile(await commitOf(app, doctor.cookie, uploadId));
    expect(file).toEqual({
      fileId: uploadId,
      mime: 'image/png',
      size: bytes.length,
      pages: null,
      width: 1000,
      height: 900,
      hasThumbnail: true,
    });
    // Again, the same answer; and the whole upload is still readable.
    expect(uploadedFile(await commitOf(app, doctor.cookie, uploadId))).toEqual(file);
    expect(upload(await statusOf(app, doctor.cookie, uploadId)).offset).toBe(bytes.length);
  });

  it('two commits and two sends of one chunk at once store one file', async () => {
    const id = await started(app, doctor.cookie, photo);
    const chunks = await Promise.all([
      chunkOf(app, doctor.cookie, id, 0, photo.bytes),
      chunkOf(app, doctor.cookie, id, 0, photo.bytes),
    ]);
    expect(chunks.some((c) => c.statusCode === 200)).toBe(true);
    const commits = await Promise.all([1, 2, 3].map(() => commitOf(app, doctor.cookie, id)));
    const files = commits.map(uploadedFile);
    expect(files[1]).toEqual(files[0]);
    expect(files[2]).toEqual(files[0]);
    expect((await sessionRow(id))?.state).toBe('committed');
  });

  it('a PDF has its pages and no thumbnail', async () => {
    const bytes = pdf(4);
    const file = await committed(app, doctor.cookie, { ...photo, bytes, mime: 'application/pdf' });
    expect(file).toMatchObject({ mime: 'application/pdf', pages: 4, hasThumbnail: false });
  });

  // What Garage itself holds is ciphertext: packages/storage/test/garage.test.ts.
  it('keeps the name sealed, in a bucket of the clinic', async () => {
    const bytes = pdf(1, 'علامة فريدة لا تظهر خارج التشفير');
    const { fileId } = await committed(app, doctor.cookie, {
      ...photo,
      bytes,
      mime: 'application/pdf',
    });
    const row = await fileRow(fileId);
    expect(row?.nameSealed?.includes(Buffer.from('أشعة'))).toBe(false);
    expect(row).toMatchObject({ claimedAt: null, sha256: sha256(bytes), createdBy: doctor.userId });
    const { output } = await garage.container.exec(['/garage', 'bucket', 'list']);
    expect(output).toContain(w.clinic.clinicId);
    // Sending a file changes no record: nothing is audited until something takes it.
    const audited = await db()
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.tenantId, w.clinic.clinicId), eq(auditEvent.targetId, fileId)));
    expect(audited).toEqual([]);
  });
});

describe('what is refused', () => {
  const refusal = async (file: Partial<FileInput>, extra: Record<string, unknown> = {}) => {
    const res = await startOf(app, doctor.cookie, { ...photo, ...file }, extra);
    return [res.statusCode, errorOf(res)] as const;
  };

  it('before a byte: too large, another type, no chart, a chart not there or archived', async () => {
    expect(await refusal({}, { size: FILE_RULES.maxBytes + 1 })).toMatchObject([
      400,
      { code: 'file_too_large', maxBytes: FILE_RULES.maxBytes },
    ]);
    expect(await refusal({ mime: 'image/heic' })).toMatchObject([
      400,
      { code: 'unsupported_type' },
    ]);
    expect(await refusal({ patientId: randomUUID() })).toMatchObject([404, { code: 'not_found' }]);
    expect(await refusal({}, { patientId: undefined })).toMatchObject([
      400,
      { code: 'validation_failed' },
    ]);
    const chart = await registered(w.world, w.owner);
    expect((await archive(w.world, w.owner, chart.id, chart.updatedAt)).statusCode).toBe(200);
    expect(await refusal({ patientId: chart.id })).toMatchObject([
      409,
      { code: 'patient_archived' },
    ]);
  });

  it('a chunk of another size', async () => {
    const id = await started(app, doctor.cookie, photo);
    const short = await chunkOf(app, doctor.cookie, id, 0, photo.bytes.subarray(1));
    expect([short.statusCode, errorOf(short)]).toMatchObject([
      400,
      { code: 'validation_failed', details: [{ path: 'body', reason: 'chunk_size' }] },
    ]);
    expect(upload(await statusOf(app, doctor.cookie, id)).offset).toBe(0);
  });

  it.each([
    ['a page named as an image', Buffer.from('<!doctype html><script>x</script>'), 'image/png'],
    ['a PDF declared an image', pdf(), 'image/jpeg'],
    ['a damaged image', Buffer.from('\x89PNG\r\n\x1a\nnothing more', 'latin1'), 'image/png'],
  ])('at the commit: %s ends the upload', async (_what, bytes, mime) => {
    const id = await started(app, doctor.cookie, { ...photo, bytes, mime, fileName: 'a.png' });
    await sent(app, doctor.cookie, id, bytes);
    const res = await commitOf(app, doctor.cookie, id);
    expect([res.statusCode, errorOf(res).code]).toEqual([400, 'unsupported_type']);
    expect((await sessionRow(id))?.state).toBe('cancelled');
    expect((await commitOf(app, doctor.cookie, id)).statusCode).toBe(404);
    expect(await fileRow(id)).toBeUndefined();
  });

  it('at the commit: bytes that are not those announced', async () => {
    const id = await started(app, doctor.cookie, photo);
    await sent(app, doctor.cookie, id, Buffer.from(photo.bytes).fill(0, 30, 31));
    const res = await commitOf(app, doctor.cookie, id);
    expect([res.statusCode, errorOf(res).code]).toEqual([400, 'checksum_mismatch']);
  });

  it('bytes anywhere but in a chunk, and JSON in one', async () => {
    const id = await started(app, doctor.cookie, photo);
    const headers = { cookie: doctor.cookie, 'content-type': 'application/octet-stream' };
    const elsewhere = await app.app.inject({
      method: 'POST',
      url: '/files/uploads',
      headers,
      payload: photo.bytes,
    });
    expect(elsewhere.statusCode).toBe(415);
    const json = await app.app.inject({
      method: 'PUT',
      url: `/files/uploads/${id}/chunks/0`,
      headers: { cookie: doctor.cookie },
      payload: { a: 1 },
    });
    expect(json.statusCode).toBe(415);
    const empty = await app.app.inject({
      method: 'PUT',
      url: `/files/uploads/${id}/chunks/0`,
      headers: { cookie: doctor.cookie },
    });
    expect(empty.statusCode).toBe(400);
  });
});

/** Rows of uploads as if started by `userId` before this test. */
async function past(
  count: number,
  row: Partial<typeof uploadSession.$inferInsert> & { createdBy: string },
): Promise<string[]> {
  const now = w.clock.now().getTime();
  const rows = Array.from({ length: count }, () => ({
    tenantId: w.clinic.clinicId,
    id: randomUUID(),
    purpose: 'expense_photo' as const,
    declaredMime: 'image/png' as const,
    size: 10,
    sha256: 'a'.repeat(64),
    keyId: 'k1',
    wrappedKey: Buffer.alloc(60),
    createdAt: new Date(now - 3_600_000),
    expiresAt: new Date(now + 3_600_000),
    ...row,
  }));
  await db().insert(uploadSession).values(rows);
  return rows.map((r) => r.id);
}
const forget = (ids: string[]) => db().delete(uploadSession).where(inArray(uploadSession.id, ids));

describe('limits', () => {
  it('50 attachments a chart in 24 hours; those cancelled do not count', async () => {
    const chart = await newChart();
    const made = { createdBy: randomUUID(), purpose: 'attachment', patientId: chart } as const;
    const done = await past(FILE_RULES.dailyLimit - 1, {
      ...made,
      state: 'committed',
      received: 10,
    });
    const given = await past(5, { ...made, state: 'cancelled' });
    const file = { ...photo, patientId: chart };
    // Two at once for the last place: one gets it.
    const both = await Promise.all([1, 2].map(() => startOf(app, doctor.cookie, file)));
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 429]);
    const refused = both.find((r) => r.statusCode === 429);
    expect(refused && errorOf(refused)).toMatchObject({
      code: 'attachments_daily_limit',
      dailyLimit: FILE_RULES.dailyLimit,
    });
    // Another chart is another day's count.
    expect((await startOf(app, doctor.cookie, photo)).statusCode).toBe(200);
    await forget([...done, ...given]);
  });

  it('a member’s starts in ten minutes, with when to try again', async () => {
    const eager = await w.member('assistant');
    const at = w.clock.now().getTime() - 4 * 60_000;
    const ids = await past(UPLOAD_LIMITS.starts, {
      createdBy: eager.userId,
      state: 'cancelled',
      createdAt: new Date(at),
    });
    const res = await startOf(app, eager.cookie, photo);
    expect([res.statusCode, errorOf(res).code]).toEqual([429, 'upload_rate_limited']);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(300);
    expect(Number(res.headers['retry-after'])).toBeLessThanOrEqual(360);
    // The others of the clinic go on.
    expect((await startOf(app, doctor.cookie, photo)).statusCode).toBe(200);
    await forget(ids);
  });

  it('bytes on their way: of a member, and of the clinic', async () => {
    const eager = await w.member('assistant');
    const full = { size: FILE_RULES.maxBytes };
    const mine = await past(15, { createdBy: eager.userId, ...full });
    expect(errorOf(await startOf(app, eager.cookie, photo)).code).toBe('upload_rate_limited');
    expect((await startOf(app, doctor.cookie, photo)).statusCode).toBe(200);
    const others = await past(45, { createdBy: randomUUID(), ...full });
    expect(errorOf(await startOf(app, doctor.cookie, photo)).code).toBe('upload_rate_limited');
    await forget([...mine, ...others]);
    expect((await startOf(app, eager.cookie, photo)).statusCode).toBe(200);
  });

  it('a committed file counts until something uses it', async () => {
    const eager = await w.member('assistant');
    const { fileId } = await committed(app, eager.cookie, photo);
    const mine = await past(15, { createdBy: eager.userId, size: FILE_RULES.maxBytes - 1 });
    // 15 bytes short of the limit: the committed photo is what fills it.
    const status = async () => (await startOf(app, eager.cookie, photo, { size: 10 })).statusCode;
    expect(await status()).toBe(429);
    await db()
      .update(storedFile)
      .set({ claimedAt: w.clock.now() })
      .where(eq(storedFile.id, fileId));
    expect(await status()).toBe(200);
    await forget(mine);
  });
});

describe('a commit that meets trouble', () => {
  /** The next parts the commit opens, changed by `change`. */
  const meddle = (change: (parts: StoredFileParts) => void) => {
    const clinics = app.app.get(ClinicStorage);
    const parts = clinics.parts.bind(clinics);
    vi.spyOn(clinics, 'parts').mockImplementationOnce(async (scope, row) => {
      const opened = await parts(scope, row);
      change(opened);
      return opened;
    });
  };
  const ready = async () => {
    const id = await started(app, doctor.cookie, photo);
    await sent(app, doctor.cookie, id, photo.bytes);
    return id;
  };

  it('given up while it stores the file: 404, and nothing stays', async () => {
    const before = await objectCount(garage, w.clinic.clinicId);
    const id = await ready();
    meddle((parts) => {
      const write = parts.write.bind(parts);
      vi.spyOn(parts, 'write').mockImplementationOnce(async (part, content) => {
        expect((await cancelOf(app, doctor.cookie, id)).statusCode).toBe(204);
        await write(part, content);
      });
    });
    expect((await commitOf(app, doctor.cookie, id)).statusCode).toBe(404);
    expect(await fileRow(id)).toBeUndefined();
    await expect
      .poll(() => objectCount(garage, w.clinic.clinicId), { timeout: 15_000 })
      .toBe(before);
  });

  it.each(['write', 'remove'] as const)('storage lost at a %s: 503, then done', async (step) => {
    const id = await ready();
    meddle((parts) => {
      vi.spyOn(parts, step).mockRejectedValueOnce(new StorageUnavailableError('test'));
    });
    expect((await commitOf(app, doctor.cookie, id)).statusCode).toBe(503);
    expect(uploadedFile(await commitOf(app, doctor.cookie, id)).fileId).toBe(id);
  });

  it('storage lost at a cancel: 503, and asked again it removes the rest', async () => {
    const before = await objectCount(garage, w.clinic.clinicId);
    const { fileId } = await committed(app, doctor.cookie, photo);
    meddle((parts) => {
      vi.spyOn(parts, 'remove').mockRejectedValueOnce(new StorageUnavailableError('test'));
    });
    expect((await cancelOf(app, doctor.cookie, fileId)).statusCode).toBe(503);
    expect((await cancelOf(app, doctor.cookie, fileId)).statusCode).toBe(204);
    await expect
      .poll(() => objectCount(garage, w.clinic.clinicId), { timeout: 15_000 })
      .toBe(before);
  });
});

describe('giving up and running out', () => {
  it('a cancel removes what was sent, a committed file too, and may be repeated', async () => {
    const before = await objectCount(garage, w.clinic.clinicId);
    const half = await started(app, doctor.cookie, photo);
    await sent(app, doctor.cookie, half, photo.bytes);
    const { fileId } = await committed(app, doctor.cookie, photo);
    for (const id of [half, fileId, half]) {
      expect((await cancelOf(app, doctor.cookie, id)).statusCode).toBe(204);
    }
    expect((await statusOf(app, doctor.cookie, half)).statusCode).toBe(404);
    expect(await fileRow(fileId)).toBeUndefined();
    await expect
      .poll(() => objectCount(garage, w.clinic.clinicId), { timeout: 15_000 })
      .toBe(before);
  });

  it('past its time: 410, and the next start removes it and its unused file', async () => {
    const before = await objectCount(garage, w.clinic.clinicId);
    const half = await started(app, doctor.cookie, photo);
    await sent(app, doctor.cookie, half, photo.bytes);
    const { fileId } = await committed(app, doctor.cookie, photo);
    await lapse(half);
    await lapse(fileId);
    for (const res of [
      await statusOf(app, doctor.cookie, half),
      await chunkOf(app, doctor.cookie, half, 0, photo.bytes),
      await commitOf(app, doctor.cookie, half),
    ]) {
      expect([res.statusCode, errorOf(res).code]).toEqual([410, 'upload_expired']);
    }
    const next = await started(app, doctor.cookie, photo);
    await cleaned(app);
    expect([await sessionRow(half), await sessionRow(fileId)]).toEqual([undefined, undefined]);
    expect(await fileRow(fileId)).toBeUndefined();
    expect((await sessionRow(next))?.state).toBe('open');
    await expect
      .poll(() => objectCount(garage, w.clinic.clinicId), { timeout: 15_000 })
      .toBe(before);
  });
});
