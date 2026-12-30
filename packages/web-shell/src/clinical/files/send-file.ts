// The upload protocol on the client (slice A-07-14; the screen contract's «إرفاق ملف» and the upload
// protocol; spec A-07 criterion 23): one file, one request at a time. Start (or ask where the upload
// stands), send the chunk that starts at the offset the server names, commit. A cut ends the call
// with `lost`; the next one goes on from the server's offset. An upload the server no longer has is
// started again. No file name, link or patient in a URL or a log.
import type { Schemas } from '@shifa/api-client-ts';
import type { ShellClient } from '../../client.ts';
import { isOutage } from '../../deadline.ts';
import type { Mime } from './formats.ts';

export type SentFile = Schemas['UploadedFile'];
type Api = ShellClient['api'];
type Upload = Schemas['Upload'];

export interface FileToSend {
  blob: Blob;
  mime: Mime;
  sha256: string;
  fileName: string;
  /** With a chart: an attachment; without: the photo of an expense's paper. */
  patientId: string | null;
  /** What a paper prints (A-08-08); neither of the above. */
  purpose?: 'logo' | 'signature' | 'stamp';
}

export type SendOutcome =
  | { kind: 'sent'; file: SentFile }
  /** No answer: go on later from where it stopped. */
  | { kind: 'lost' }
  /** The server is there and says not now; `afterMs` when it named a time. */
  | { kind: 'later'; afterMs: number | null }
  /** The session is over: kept until the member signs in again. */
  | { kind: 'signedOut' }
  | { kind: 'refused'; code: string; limit: number | null }
  | { kind: 'stopped' };

export interface SendHooks {
  /** The upload has its id (kept, to go on after a reload) or lost it. */
  onUpload: (uploadId: string | null) => void | Promise<void>;
  /** Bytes the server confirmed. `resumed`: it went on from there after a cut. */
  onOffset: (offset: number, resumed: boolean) => void;
  /** Asked before an upload the server does not have is begun again: why not, or null. */
  notTheirs?: () => Promise<SendOutcome | null>;
}

/** How often one call starts again an upload the server gave up or found damaged. */
const RESTARTS = 2;
/** Chunk answers in a row that did not move the offset, before giving the server a rest. */
const STUCK = 3;

interface ErrorFacts {
  code: string;
  offset: number | null;
  dailyLimit: number | null;
}

function factsOf(body: unknown): ErrorFacts | null {
  const error = (body as { error?: Record<string, unknown> } | undefined)?.error;
  if (typeof error?.['code'] !== 'string') return null;
  const number = (key: string) => (typeof error[key] === 'number' ? error[key] : null);
  return { code: error['code'], offset: number('offset'), dailyLimit: number('dailyLimit') };
}

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

export type Asked<T> =
  | { ok: true; data: T }
  /** The server no longer has this upload. */
  | { ok: false; gone: true }
  | { ok: false; gone: false; facts: ErrorFacts | null; outcome: SendOutcome };

function retryAfter(response: Response): number | null {
  const seconds = Number(response.headers.get('retry-after') ?? Number.NaN);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) * 1000 : null;
}

export async function ask<T>(
  send: () => Promise<Answer<T>>,
  signal: AbortSignal,
): Promise<Asked<T>> {
  const no = (outcome: SendOutcome, facts: ErrorFacts | null = null) =>
    ({ ok: false, gone: false, facts, outcome }) as const;
  const stopped = () => signal.aborted;
  if (stopped()) return no({ kind: 'stopped' });
  let answer: Answer<T>;
  try {
    answer = await send();
  } catch {
    return no({ kind: stopped() ? 'stopped' : 'lost' });
  }
  const { response } = answer;
  if (response.ok) return { ok: true, data: answer.data as T };
  if (response.status === 401) return no({ kind: 'signedOut' });
  const facts = factsOf(answer.error);
  // The device is in a patient's hands (B-02-09): not a try of this file, which goes on after.
  if (response.status === 423) return no({ kind: 'lost' }, facts);
  const limited = response.status === 429 && facts?.code !== 'attachments_daily_limit';
  const afterMs = retryAfter(response);
  // The server, its database or its storage away for a while: no answer (OD-242), never the file's fault.
  if (isOutage(response.status) && afterMs === null) return no({ kind: 'lost' }, facts);
  // A page of a proxy or a captive portal has no error envelope: the API said nothing yet.
  if (response.status >= 500 || limited || facts === null)
    return no({ kind: 'later', afterMs }, facts);
  return no({ kind: 'refused', code: facts.code, limit: facts.dailyLimit }, facts);
}

/** For the answers about one upload: 404 and 410 say that it is no more. */
export async function askUpload<T>(
  send: () => Promise<Answer<T>>,
  signal: AbortSignal,
): Promise<Asked<T>> {
  let status = 0;
  const asked = await ask(async () => {
    const answer = await send();
    status = answer.response.status;
    return answer;
  }, signal);
  if (!asked.ok && !asked.gone && asked.outcome.kind === 'refused' && [404, 410].includes(status))
    return { ok: false, gone: true };
  return asked;
}

const start = (api: Api, file: FileToSend, signal: AbortSignal) =>
  ask<Upload>(
    () =>
      api.POST('/files/uploads', {
        signal,
        body: {
          purpose: file.purpose ?? (file.patientId === null ? 'expense_photo' : 'attachment'),
          ...(file.patientId === null ? {} : { patientId: file.patientId }),
          declaredMime: file.mime,
          size: file.blob.size,
          sha256: file.sha256,
          ...(file.fileName === '' ? {} : { fileName: file.fileName }),
        },
      }),
    signal,
  );

const at = (uploadId: string) => ({ path: { uploadId } });

const sendChunk = (api: Api, upload: Upload, offset: number, file: Blob, signal: AbortSignal) =>
  askUpload<{ offset: number }>(
    () =>
      api.PUT('/files/uploads/{uploadId}/chunks/{offset}', {
        signal,
        params: { path: { uploadId: upload.uploadId, offset } },
        headers: { 'content-type': 'application/octet-stream' },
        // Typed as a string by the document; the bytes go as they are.
        body: file.slice(offset, offset + upload.chunkSize) as unknown as string,
        bodySerializer: (body) => body as unknown as Blob,
      }),
    signal,
  );

/** Sends what is missing with `chunk`; null once every byte is confirmed. */
export async function sendChunks(
  upload: Pick<Upload, 'offset' | 'size'>,
  chunk: (offset: number) => Promise<Asked<{ offset: number }>>,
  onOffset: SendHooks['onOffset'],
): Promise<SendOutcome | 'gone' | null> {
  let { offset } = upload;
  let stuck = 0;
  while (offset < upload.size) {
    const asked = await chunk(offset);
    let next: number;
    if (asked.ok) next = asked.data.offset;
    else if (asked.gone) return 'gone';
    // The chunk had landed and its answer was lost: go on from where the server is.
    else if (asked.facts?.code === 'offset_mismatch' && asked.facts.offset !== null)
      next = asked.facts.offset;
    else return asked.outcome;
    stuck = next > offset ? 0 : stuck + 1;
    if (stuck >= STUCK) return { kind: 'later', afterMs: null };
    offset = next;
    onOffset(offset, false);
  }
  return null;
}

/** Sends `file` whole, going on with `uploadId` when it was begun before. */
export async function sendFile(
  api: Api,
  file: FileToSend,
  uploadId: string | null,
  hooks: SendHooks,
  signal: AbortSignal,
): Promise<SendOutcome> {
  let known = uploadId;
  for (let restarts = 0; restarts <= RESTARTS; restarts += 1) {
    let upload: Upload;
    if (known === null) {
      const started = await start(api, file, signal);
      if (!started.ok) return started.gone ? { kind: 'lost' } : started.outcome;
      upload = started.data;
      await hooks.onUpload(upload.uploadId);
    } else {
      const id = known;
      const found = await askUpload<Upload>(
        () => api.GET('/files/uploads/{uploadId}', { signal, params: at(id) }),
        signal,
      );
      if (!found.ok && !found.gone) return found.outcome;
      if (!found.ok) {
        const why = await hooks.notTheirs?.();
        if (why) return why;
        known = null;
        await hooks.onUpload(null);
        continue;
      }
      upload = found.data;
      hooks.onOffset(upload.offset, upload.offset > 0);
    }
    const cut = await sendChunks(
      upload,
      (offset) => sendChunk(api, upload, offset, file.blob, signal),
      (offset, resumed) => {
        hooks.onOffset(offset, resumed);
      },
    );
    if (cut !== null && cut !== 'gone') return cut;
    if (cut === null) {
      const { uploadId: id } = upload;
      const done = await askUpload<SentFile>(
        () => api.POST('/files/uploads/{uploadId}/commit', { signal, params: at(id) }),
        signal,
      );
      if (done.ok) return { kind: 'sent', file: done.data };
      if (!done.gone) {
        // Bytes missing after all: ask where it stands and go on.
        if (done.facts?.code === 'offset_mismatch') {
          known = id;
          continue;
        }
        if (done.facts?.code !== 'checksum_mismatch') return done.outcome;
      }
    }
    const why = await hooks.notTheirs?.();
    if (why) return why;
    // The server no longer has it, or it arrived damaged: from the beginning.
    known = null;
    await hooks.onUpload(null);
  }
  return { kind: 'later', afterMs: null };
}

/** Gives an upload up; the server removes an unfinished one by itself after a day. */
export async function cancelUpload(api: Api, uploadId: string): Promise<void> {
  try {
    await api.DELETE('/files/uploads/{uploadId}', { params: at(uploadId) });
  } catch {
    // Offline: it expires.
  }
}
