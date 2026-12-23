// Helpers for the A-07-08 file tests: synthetic files (drawn here, no picture of anyone), the
// upload routes checked against their contracts, and the clinic's rows and objects read past the API.
import { createHash, randomBytes } from 'node:crypto';
import { FILE_RULES, type FilePurpose, Upload, UploadedFile, UploadOffset } from '@shifa/contracts';
import { storedFile, uploadSession } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import type { TestGarage } from '@shifa/storage/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import sharp from 'sharp';
import { UploadCleaner } from '../../src/modules/files/index.ts';
import { get, post } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';

const db = () => superuserDb(workerDatabaseName());

const canvas = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 40, g: 120, b: 160 } } });

export const png = (width = 60, height = 40) => canvas(width, height).png().toBuffer();
export const webp = () => canvas(50, 50).webp().toBuffer();
/** Wider than high in its pixels, and shown turned: 40 × 90 as a person sees it. */
export const turnedJpeg = () => canvas(90, 40).jpeg().withMetadata({ orientation: 6 }).toBuffer();

/** An image of several chunks: noise does not compress. */
export async function largePng(): Promise<Buffer> {
  const [width, height] = [1000, 900];
  return sharp(randomBytes(width * height * 3), { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
}

export const pdf = (pages = 3, filler = '') =>
  Buffer.from(
    [
      '%PDF-1.4',
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
      `2 0 obj << /Type /Pages /Count ${String(pages)} /Kids [] >> endobj`,
      `% ${filler}`,
      '%%EOF',
    ].join('\n'),
  );

export const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

export interface FileInput {
  bytes: Buffer;
  mime: string;
  purpose?: FilePurpose;
  patientId?: string;
  fileName?: string;
}

export const startOf = (
  app: TestApp,
  cookie: string,
  { bytes, mime, purpose = 'attachment', ...rest }: FileInput,
  extra: Record<string, unknown> = {},
) =>
  post(
    app,
    '/files/uploads',
    { purpose, declaredMime: mime, size: bytes.length, sha256: sha256(bytes), ...rest, ...extra },
    cookie,
  );

export function chunkOf(app: TestApp, cookie: string, id: string, offset: number, bytes: Buffer) {
  return app.app.inject({
    method: 'PUT',
    url: `/files/uploads/${id}/chunks/${String(offset)}`,
    headers: { cookie, 'content-type': 'application/octet-stream' },
    payload: bytes,
  });
}

export const statusOf = (app: TestApp, cookie: string, id: string) =>
  get(app, `/files/uploads/${id}`, cookie);
export const commitOf = (app: TestApp, cookie: string, id: string) =>
  app.app.inject({ method: 'POST', url: `/files/uploads/${id}/commit`, headers: { cookie } });
export const cancelOf = (app: TestApp, cookie: string, id: string) =>
  app.app.inject({ method: 'DELETE', url: `/files/uploads/${id}`, headers: { cookie } });

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`files: ${String(res.statusCode)} ${res.body}`);
  return res.json();
}
export const upload = (res: LightMyRequestResponse) => Upload.parse(ok(res));
export const uploadedFile = (res: LightMyRequestResponse) => UploadedFile.parse(ok(res));

/** Starts an upload; its id. */
export async function started(app: TestApp, cookie: string, file: FileInput): Promise<string> {
  return upload(await startOf(app, cookie, file)).uploadId;
}

/** Sends the chunks of `bytes` from `offset` on. */
export async function sent(app: TestApp, cookie: string, id: string, bytes: Buffer, offset = 0) {
  for (let at = offset; at < bytes.length; at += FILE_RULES.chunkBytes) {
    const chunk = bytes.subarray(at, at + FILE_RULES.chunkBytes);
    const answer = UploadOffset.parse(ok(await chunkOf(app, cookie, id, at, chunk)));
    if (answer.offset !== at + chunk.length) throw new Error('the server is at another offset');
  }
}

/** A whole upload: the committed file. */
export async function committed(app: TestApp, cookie: string, file: FileInput) {
  const id = await started(app, cookie, file);
  await sent(app, cookie, id, file.bytes);
  return uploadedFile(await commitOf(app, cookie, id));
}

export async function sessionRow(id: string) {
  const [row] = await db().select().from(uploadSession).where(eq(uploadSession.id, id));
  return row;
}
export async function fileRow(id: string) {
  const [row] = await db().select().from(storedFile).where(eq(storedFile.id, id));
  return row;
}

/** Puts an upload's time in the past, as if a day had gone by. */
export async function lapse(id: string): Promise<void> {
  const at = Date.now() - 2 * 3_600_000;
  await db()
    .update(uploadSession)
    .set({ createdAt: new Date(at), expiresAt: new Date(at + 3_600_000) })
    .where(eq(uploadSession.id, id));
}

/** The cleaner's runs in progress have ended. */
export const cleaned = (app: TestApp) => app.app.get(UploadCleaner).settled();

/** Objects in the clinic's bucket, by Garage's own count. */
export async function objectCount(garage: TestGarage, tenantId: string): Promise<number> {
  const info = (await garage.admin(`GetBucketInfo?globalAlias=shifa-${tenantId}`)) as {
    objects: number;
  };
  return info.objects;
}
