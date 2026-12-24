// Helpers of the A-11a-02 verification tests: a paper sent in chunks and kept, a request with its
// three papers, the super admin's reads and decisions, and a PDF that really opens (made here).

import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import {
  FILE_RULES,
  type PaperKind,
  Upload,
  UploadOffset,
  VerificationQueue,
  VerificationReview,
  VerificationState,
} from '@shifa/contracts';
import { verificationPaper } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { png, sha256 } from '../files/support.ts';
import { command } from '../public-page/support.ts';
import { get, post } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';

export const CHUNK = FILE_RULES.chunkBytes;

/** A PDF of blank sheets, the first with a red square at its left foot. */
export function sheets(pages: number): Buffer {
  const kids = Array.from({ length: pages }, (_, i) => `${String(i + 4)} 0 R`).join(' ');
  const ink = '1 0 0 rg 0 0 100 100 re f';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${String(pages)} /Kids [${kids}] >>`,
    `<< /Length ${String(ink.length)} >>\nstream\n${ink}\nendstream`,
    ...Array.from(
      { length: pages },
      (_, i) =>
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300]${i === 0 ? ' /Contents 3 0 R' : ''} >>`,
    ),
  ];
  let text = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = text.length;
    text += `${String(i + 1)} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const table = offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  const size = String(objects.length + 1);
  const end = String(text.length);
  text += `xref\n0 ${size}\n0000000000 65535 f \n${table}`;
  text += `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${end}\n%%EOF\n`;
  return Buffer.from(text, 'latin1');
}

/**
 * A PDF of one page and about 1 KB whose table unpacks to `mebibytes` of zeros: what PDFium alone
 * would accept, and pay for with the process's memory.
 */
export function bomb(mebibytes: number): Buffer {
  let text = '%PDF-1.5\n';
  const at: number[] = [];
  for (const body of [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] >>',
  ]) {
    at.push(text.length);
    text += `${String(at.length)} 0 obj\n${body}\nendobj\n`;
  }
  const start = text.length;
  const table = Buffer.alloc(mebibytes * 1024 * 1024);
  [...at, start].forEach((offset, i) => {
    table.writeUInt8(1, (i + 1) * 4);
    table.writeUInt16BE(offset, (i + 1) * 4 + 1);
  });
  const packed = deflateSync(deflateSync(table));
  text += `4 0 obj\n<< /Type /XRef /Size 5 /Root 1 0 R /W [1 2 1] /Filter [/FlateDecode /FlateDecode] /Length ${String(packed.length)} >>\nstream\n`;
  const end = `\nendstream\nendobj\nstartxref\n${String(start)}\n%%EOF\n`;
  return Buffer.concat([Buffer.from(text, 'latin1'), packed, Buffer.from(end, 'latin1')]);
}

export function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}

export const mine = async (app: TestApp, cookie: string) =>
  VerificationState.parse(ok(await get(app, '/me/verification', cookie)));

export const startPaper = (
  app: TestApp,
  cookie: string,
  kind: PaperKind,
  bytes: Buffer,
  changed: Record<string, unknown> = {},
) =>
  post(
    app,
    '/me/verification/papers',
    { kind, type: 'image/png', size: bytes.length, sha256: sha256(bytes), ...changed },
    cookie,
  );
export const chunkOf = (app: TestApp, cookie: string, id: string, offset: number, bytes: Buffer) =>
  app.app.inject({
    method: 'PUT',
    url: `/me/verification/papers/${id}/chunks/${String(offset)}`,
    headers: { cookie, 'content-type': 'application/octet-stream' },
    payload: bytes,
  });
export const commitOf = (app: TestApp, cookie: string, id: string) =>
  app.app.inject({
    method: 'POST',
    url: `/me/verification/papers/${id}/commit`,
    headers: { cookie },
  });

/** Every byte of a paper sent, not committed: its id. */
export async function uploaded(
  app: TestApp,
  cookie: string,
  kind: PaperKind,
  bytes: Buffer,
  changed: Record<string, unknown> = {},
): Promise<string> {
  const { uploadId, chunkSize } = Upload.parse(
    ok(await startPaper(app, cookie, kind, bytes, changed)),
  );
  for (let at = 0; at < bytes.length; at += chunkSize) {
    const part = bytes.subarray(at, at + chunkSize);
    UploadOffset.parse(ok(await chunkOf(app, cookie, uploadId, at, part)));
  }
  return uploadId;
}

/** A paper kept and ready to be sent. */
export async function paper(
  app: TestApp,
  cookie: string,
  kind: PaperKind,
  bytes?: Buffer,
  changed: Record<string, unknown> = {},
): Promise<string> {
  const id = await uploaded(app, cookie, kind, bytes ?? (await png()), changed);
  VerificationState.parse(ok(await commitOf(app, cookie, id)));
  return id;
}

export const DETAILS = {
  name: 'رنا العلي',
  specialty: 'general',
  licenceNumber: 'حلب-4471',
  licenceEndsOn: null as string | null,
};

export const submitOf = (
  app: TestApp,
  cookie: string,
  version: number,
  changed: Partial<typeof DETAILS> = {},
) => post(app, '/me/verification/submit', { ...command(version), ...DETAILS, ...changed }, cookie);

/** The three papers and the request, waiting for the platform. */
export async function sent(
  app: TestApp,
  cookie: string,
  changed: Partial<typeof DETAILS> = {},
): Promise<VerificationState> {
  for (const kind of ['identity', 'degree', 'licence'] as const) await paper(app, cookie, kind);
  const { version } = await mine(app, cookie);
  return VerificationState.parse(ok(await submitOf(app, cookie, version, changed)));
}

export const reviewOf = (app: TestApp, admin: string, id: string) =>
  get(app, `/platform/verifications/${id}`, admin);
export const review = async (app: TestApp, admin: string, id: string) =>
  VerificationReview.parse(ok(await reviewOf(app, admin, id)));
export const queueOf = async (app: TestApp, admin: string, list: string, cursor?: string) =>
  VerificationQueue.parse(
    ok(
      await get(
        app,
        `/platform/verifications?list=${list}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
        admin,
      ),
    ),
  );

type Decision = 'return' | 'approve' | 'stop' | 'reopen';
export const decideOf = (
  app: TestApp,
  admin: string,
  id: string,
  decision: Decision,
  body: Record<string, unknown>,
) => post(app, `/platform/verifications/${id}/${decision}`, body, admin);

/** A decision on the version as it stands. */
export async function decide(
  app: TestApp,
  admin: string,
  id: string,
  decision: Decision,
  body: Record<string, unknown>,
): Promise<VerificationReview> {
  const { version } = await review(app, admin, id);
  const full = { commandId: randomUUID(), expectVersion: version, ...body };
  return VerificationReview.parse(ok(await decideOf(app, admin, id, decision, full)));
}

/** The doctor's paper rows, oldest first. */
export const paperRows = (userId: string) =>
  superuserDb(workerDatabaseName())
    .select()
    .from(verificationPaper)
    .where(eq(verificationPaper.userId, userId))
    .orderBy(asc(verificationPaper.createdAt), asc(verificationPaper.id));
