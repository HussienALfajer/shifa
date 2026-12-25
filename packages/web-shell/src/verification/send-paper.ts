// One paper on its way to the platform (slice A-11a-03; spec A-11a criterion 1): checked here first by
// its first bytes and size, a picture made smaller and without what the camera wrote into it, then
// sent in chunks at the server's offset as `clinical/files/send-file.ts` sends a file. Nothing of it is
// kept on the device, and no name of it leaves the device.
import { VERIFICATION_RULES } from '@shifa/contracts';
import type { ShellClient } from '../client.ts';
import { type Mime, sha256Of, typeOf } from '../clinical/files/formats.ts';
import { type Draw, preparePicture } from '../clinical/files/picture.ts';
import { ask, askUpload, type SendOutcome, sendChunks } from '../clinical/files/send-file.ts';
import type { PaperKind, Verification } from './data.ts';

/** Why a paper did not go, as its row says it. */
export type PaperRefusal =
  | { why: 'type' | 'heic' | 'unreadable' | 'lost' | 'limited' | 'closed' }
  | { why: 'large'; bytes: number };

export interface ReadyPaper {
  blob: Blob;
  mime: Mime;
}

const MAX = VERIFICATION_RULES.paperMaxBytes;

export async function preparePaper(file: File, draw?: Draw): Promise<ReadyPaper | PaperRefusal> {
  const type = await typeOf(file);
  if (type === null) return { why: 'type' };
  let ready: ReadyPaper;
  if (type === 'application/pdf') ready = { blob: file, mime: type };
  else {
    try {
      const picture = await preparePicture(file, type === 'heic' ? null : type, 0, draw);
      ready = { blob: picture.blob, mime: picture.mime };
    } catch {
      return { why: type === 'heic' ? 'heic' : 'unreadable' };
    }
  }
  return ready.blob.size > MAX ? { why: 'large', bytes: ready.blob.size } : ready;
}

/** How often a cut is tried again before the row says so. */
const TRIES = 4;
const REST_MS = 1500;

const REFUSED: Record<string, PaperRefusal> = {
  unsupported_type: { why: 'unreadable' },
  upload_rate_limited: { why: 'limited' },
  stopped: { why: 'closed' },
  in_review: { why: 'closed' },
};

function refusalOf(outcome: SendOutcome, code: string | undefined, bytes: number): PaperRefusal {
  if (code === 'file_too_large') return { why: 'large', bytes };
  return REFUSED[code ?? ''] ?? { why: outcome.kind === 'refused' ? 'unreadable' : 'lost' };
}

const rest = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, REST_MS);
    signal.addEventListener('abort', done);
  });

/** The state once the paper is kept; null when it was given up. */
export async function sendPaper(
  api: ShellClient['api'],
  kind: PaperKind,
  paper: ReadyPaper,
  onOffset: (offset: number) => void,
  signal: AbortSignal,
): Promise<Verification | PaperRefusal | null> {
  const { blob, mime } = paper;
  const sha256 = await sha256Of(await blob.arrayBuffer());
  let upload: { paperId: string; size: number; chunkSize: number } | null = null;
  // Where the server stands; a chunk sent at another offset is answered with the right one.
  let offset = 0;
  for (let tried = 0; tried < TRIES; tried += 1) {
    if (tried > 0) await rest(signal);
    if (signal.aborted) return null;
    if (upload === null) {
      const started = await ask(
        () =>
          api.POST('/me/verification/papers', {
            signal,
            body: { kind, type: mime, size: blob.size, sha256 },
          }),
        signal,
      );
      if (!started.ok) {
        if (started.gone) continue;
        if (started.outcome.kind === 'lost') continue;
        return refusalOf(started.outcome, started.facts?.code, blob.size);
      }
      const { uploadId, size, chunkSize } = started.data;
      upload = { paperId: uploadId, size, chunkSize };
      ({ offset } = started.data);
    }
    const { paperId, size, chunkSize } = upload;
    const cut = await sendChunks(
      { offset, size },
      (at) =>
        askUpload(
          () =>
            api.PUT('/me/verification/papers/{paperId}/chunks/{offset}', {
              signal,
              params: { path: { paperId, offset: at } },
              headers: { 'content-type': 'application/octet-stream' },
              // Typed as a string by the document; the bytes go as they are.
              body: blob.slice(at, at + chunkSize) as unknown as string,
              bodySerializer: (body) => body as unknown as Blob,
            }),
          signal,
        ),
      (at) => {
        offset = at;
        onOffset(at);
      },
    );
    if (cut === 'gone') {
      upload = null;
      continue;
    }
    if (cut !== null) {
      if (cut.kind === 'lost' || cut.kind === 'later') continue;
      return refusalOf(cut, cut.kind === 'refused' ? cut.code : undefined, blob.size);
    }
    const kept = await askUpload(
      () =>
        api.POST('/me/verification/papers/{paperId}/commit', {
          signal,
          params: { path: { paperId } },
        }),
      signal,
    );
    if (kept.ok) return kept.data;
    // No longer there, or it arrived damaged: from the beginning.
    if (kept.gone || kept.facts?.code === 'checksum_mismatch') upload = null;
    else if (kept.facts?.code === 'offset_mismatch') offset = kept.facts.offset ?? 0;
    else if (kept.outcome.kind === 'refused')
      return refusalOf(kept.outcome, kept.facts?.code, blob.size);
  }
  return signal.aborted ? null : { why: 'lost' };
}
