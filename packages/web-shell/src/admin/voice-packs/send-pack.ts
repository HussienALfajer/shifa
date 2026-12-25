// Sends a voice pack's archive in chunks (slice A-10-05; spec A-10 criterion 8; the upload protocol of
// A-07-14 on its own routes): start, the chunk at the offset the server names, commit. A cut answers
// `lost` with the upload, and the next call goes on from where the server is.
import type { Schemas } from '@shifa/api-client-ts';
import type { Api, VoicePack } from './data.ts';

type Upload = Schemas['Upload'];

export type SendPack =
  | { kind: 'sent'; pack: VoicePack }
  /** No answer: go on from `upload` (null: it never began). */
  | { kind: 'lost'; upload: Upload | null }
  | { kind: 'refused'; code: string }
  | { kind: 'stopped' };

/** Chunk answers in a row that did not move the offset, before giving up for now. */
const STUCK = 3;

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

type Asked<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'refused'; code: string; status: number; offset: number | null }
  | { kind: 'lost' };

async function ask<T>(send: () => Promise<Answer<T>>): Promise<Asked<T>> {
  try {
    const { data, error, response } = await send();
    if (response.ok) return { kind: 'ok', data: data as T };
    const facts = (error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
    if (response.status >= 500 || !facts) return { kind: 'lost' };
    return {
      kind: 'refused',
      code: facts.details?.find((d) => d.reason)?.reason ?? facts.code,
      status: response.status,
      offset: facts.offset ?? null,
    };
  } catch {
    return { kind: 'lost' };
  }
}

export async function sendPack(
  api: Api,
  file: Blob,
  sha256: string,
  before: Upload | null,
  onSent: (bytes: number) => void,
  signal: AbortSignal,
): Promise<SendPack> {
  let upload = before;
  /** To go on from `from`; null: the server no longer has it, the next call begins again. */
  const again = (from: Upload | null): SendPack =>
    signal.aborted ? { kind: 'stopped' } : { kind: 'lost', upload: from };
  const ended = (asked: { kind: 'refused'; code: string } | { kind: 'lost' }): SendPack =>
    asked.kind === 'lost' || signal.aborted ? again(upload) : { kind: 'refused', code: asked.code };
  const missing = (asked: { kind: 'refused'; status: number } | { kind: 'lost' }) =>
    asked.kind === 'refused' && asked.status === 404;
  if (upload === null) {
    const started = await ask<Upload>(() =>
      api.POST('/platform/voice-packs/uploads', { signal, body: { size: file.size, sha256 } }),
    );
    if (started.kind !== 'ok') return ended(started);
    upload = started.data;
  }
  const { uploadId, chunkSize } = upload;
  let { offset } = upload;
  let stuck = 0;
  while (offset < file.size) {
    const at = offset;
    const asked = await ask<{ offset: number }>(() =>
      api.PUT('/platform/voice-packs/uploads/{uploadId}/chunks/{offset}', {
        signal,
        params: { path: { uploadId, offset: at } },
        headers: { 'content-type': 'application/octet-stream' },
        // Typed as a string by the document; the bytes go as they are.
        body: file.slice(at, at + chunkSize) as unknown as string,
        bodySerializer: (body) => body as unknown as Blob,
      }),
    );
    let next: number;
    if (asked.kind === 'ok') next = asked.data.offset;
    // The chunk had landed and its answer was lost: go on from where the server is.
    else if (asked.kind === 'refused' && asked.offset !== null) next = asked.offset;
    else return missing(asked) ? again(null) : ended(asked);
    stuck = next > offset ? 0 : stuck + 1;
    offset = next;
    upload = { ...upload, offset };
    if (stuck >= STUCK) return again(upload);
    onSent(offset);
  }
  const done = await ask<VoicePack>(() =>
    api.POST('/platform/voice-packs/uploads/{uploadId}/commit', {
      signal,
      params: { path: { uploadId } },
    }),
  );
  if (done.kind === 'ok') return { kind: 'sent', pack: done.data };
  if (done.kind === 'refused' && done.offset !== null)
    return again({ ...upload, offset: done.offset });
  return missing(done) ? again(null) : ended(done);
}
