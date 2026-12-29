// Fixtures of «إرفاق ملف», the gallery and the viewer (slice A-07-14; drawings `A07Attach`,
// `A07Gallery`, approved 2026-12-16; the screen contract's rows of the same names): a server that
// takes uploads in chunks as the API does (`packages/contracts/src/files.ts`), keeps them, cuts the
// line or refuses when a test says so; attachments in every state. Typed from the generated client
// and parsed with the contracts by a07-contract.test.ts. Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import { createShellClient } from '../src/client.ts';
import type { Mime } from '../src/clinical/files/formats.ts';
import type { QueuedMeta, QueueOwner } from '../src/clinical/files/queue-store.ts';
import { AID } from './a04-support.ts';
import { IN_ROOM, SAMER } from './a05-board-support.ts';
import { json } from './support.ts';

export type Attachment = Schemas['AttachmentSummary'];
export type Context = Schemas['AttachContext'];

export const PATIENT = IN_ROOM.patient;
export const CHUNK = 1024 * 1024;

const codes = (word: string) => Array.from(word, (letter) => letter.charCodeAt(0));

/** `size` bytes that begin as a file of `mime` does. */
export function bytesOf(mime: Mime | 'heic' | 'text', size: number): Uint8Array<ArrayBuffer> {
  const heads: Record<string, number[]> = {
    'image/jpeg': [0xff, 0xd8, 0xff, 0xe0],
    'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    'image/webp': codes('RIFF0000WEBP'),
    'application/pdf': codes('%PDF-1.7\n'),
    heic: codes('0000ftypheic'),
    text: codes('hello'),
  };
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i += 997) bytes[i] = i % 251;
  bytes.set((heads[mime] ?? []).slice(0, size));
  return bytes;
}

export const fileOf = (name: string, mime: Mime | 'heic' | 'text', size = 200_000, tail = '') =>
  new File([bytesOf(mime, size), tail], name);

/** A PDF whose page tree says `pages`. */
export const pdfOf = (name: string, pages: number, size = 200_000) =>
  fileOf(
    name,
    'application/pdf',
    size,
    `\n1 0 obj\n<< /Type /Pages /Kids [2 0 R] /Count ${String(pages)} >>\nendobj\n`,
  );

export const meta = (extra: Partial<QueuedMeta> = {}): QueuedMeta => ({
  patientId: PATIENT.id,
  patientName: PATIENT.displayName,
  fileName: 'cbc-result.pdf',
  mime: 'application/pdf',
  sha256: 'a'.repeat(64),
  pages: 3,
  type: 'lab_result',
  paperDate: '2026-12-01',
  visit: { kind: 'none' },
  visitWords: null,
  commandId: crypto.randomUUID(),
  ...extra,
});

export function attachment(n: number, extra: Partial<Attachment> = {}): Attachment {
  return {
    id: AID(800 + n),
    teeth: [],
    type: 'lab_result',
    paperDate: '2026-12-01',
    visitId: null,
    fileName: `paper-${String(n)}.jpg`,
    mime: 'image/jpeg',
    size: 1_258_000,
    pages: null,
    width: 1920,
    height: 2560,
    uploadedBy: { memberId: SAMER.memberId, name: SAMER.name },
    uploadedAt: '2026-12-01T06:55:00.000Z',
    afterSigning: false,
    fromFileNumber: null,
    hidden: null,
    allowed: ['edit_attachment', 'hide_attachment'],
    version: 1,
    ...extra,
  };
}

export const pdfAttachment = (n: number, extra: Partial<Attachment> = {}) =>
  attachment(n, {
    fileName: `paper-${String(n)}.pdf`,
    mime: 'application/pdf',
    pages: 3,
    width: null,
    height: null,
    ...extra,
  });

export const hiddenAttachment = (n: number, extra: Partial<Attachment> = {}) =>
  attachment(n, {
    hidden: {
      reason: 'other_patient',
      note: null,
      byName: SAMER.name,
      at: '2026-12-01T07:05:00.000Z',
    },
    allowed: ['restore_attachment'],
    ...extra,
  });

export const context = (extra: Partial<Context> = {}): Context => ({
  visits: [],
  todayCount: 0,
  dailyLimit: 50,
  ...extra,
});

interface Kept {
  body: Schemas['StartUploadRequest'];
  bytes: Uint8Array;
  offset: number;
  committed: boolean;
}

export interface FileServer {
  /** Whose session answers: another's after a switch in another tab; null when signed out. */
  who: QueueOwner | null;
  uploads: Map<string, Kept>;
  /** What was attached, by command. */
  attached: { patientId: string; body: Schemas['AttachRequest'] }[];
  calls: string[];
  /** Answers in place of the server, when it returns something; throw for a cut line. */
  before: (call: string) => Response | undefined | Promise<Response | undefined>;
  /** The answer, or null for a path that is not of files. */
  answer: (request: Request) => Promise<Response | null>;
}

/** The shell's client over `server` alone. */
export const apiOf = (server: FileServer) =>
  createShellClient({
    origin: 'https://clinic.test',
    fetch: async (request) => {
      if (request.url.endsWith('/auth/session'))
        return server.who ? json(200, server.who) : refusal(401, 'unauthorized');
      const answer = await server.answer(request);
      if (!answer) throw new Error(`unexpected ${request.url}`);
      return answer;
    },
  }).api;

const refusal = (status: number, code: string, extra: Record<string, unknown> = {}) =>
  json(status, { error: { code, message: 'Error', ...extra } });

/** The upload and attach routes as the API answers them. */
export function fileServer(): FileServer {
  let made = 0;
  const server: FileServer = {
    who: null,
    uploads: new Map(),
    attached: [],
    calls: [],
    before: () => undefined,
    answer: async (request) => {
      const path = new URL(request.url).pathname.replace(/^\/api/, '');
      if (!/^\/files\/uploads|\/attachments$/.test(path) || request.method === 'GET') {
        if (!path.startsWith('/files/uploads')) return null;
      }
      const call = `${request.method} ${path}`;
      server.calls.push(call);
      const early = await server.before(call);
      if (early) return early;
      return respond(request, path);
    },
  };
  const upload = (id: string, kept: Kept) => ({
    uploadId: id,
    size: kept.body.size,
    chunkSize: CHUNK,
    offset: kept.offset,
    expiresAt: '2099-01-01T00:00:00.000Z',
  });
  async function respond(request: Request, path: string): Promise<Response> {
    const attach = /^\/clinical\/patients\/([^/]+)\/attachments$/.exec(path);
    if (attach) {
      const body = (await request.json()) as Schemas['AttachRequest'];
      const kept = server.uploads.get(body.fileId);
      if (!kept?.committed) return refusal(404, 'file_not_found');
      if (!server.attached.some((a) => a.body.commandId === body.commandId))
        server.attached.push({ patientId: attach[1] ?? '', body });
      return json(200, attachment(server.attached.length, { type: body.type }));
    }
    if (path === '/files/uploads') {
      made += 1;
      const id = AID(900 + made);
      const body = (await request.json()) as Schemas['StartUploadRequest'];
      const kept = { body, bytes: new Uint8Array(body.size), offset: 0, committed: false };
      server.uploads.set(id, kept);
      return json(200, upload(id, kept));
    }
    const [, , , id = '', action, at] = path.split('/');
    const kept = server.uploads.get(id);
    if (!kept) return refusal(404, 'not_found');
    if (request.method === 'DELETE') {
      server.uploads.delete(id);
      return new Response(null, { status: 204 });
    }
    if (action === undefined) return json(200, upload(id, kept));
    if (action === 'commit') {
      if (kept.offset < kept.body.size)
        return refusal(409, 'offset_mismatch', { offset: kept.offset });
      kept.committed = true;
      return json(200, {
        fileId: id,
        mime: kept.body.declaredMime,
        size: kept.body.size,
        pages: null,
        width: null,
        height: null,
        hasThumbnail: false,
      });
    }
    const offset = Number(at);
    if (offset !== kept.offset) return refusal(409, 'offset_mismatch', { offset: kept.offset });
    const chunk = new Uint8Array(await request.arrayBuffer());
    if (chunk.length !== Math.min(CHUNK, kept.body.size - offset))
      return refusal(400, 'validation_failed', { details: [{ path: '', code: 'chunk_size' }] });
    kept.bytes.set(chunk, offset);
    kept.offset += chunk.length;
    return json(200, { offset: kept.offset });
  }
  return server;
}
