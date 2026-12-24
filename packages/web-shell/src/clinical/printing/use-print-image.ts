// One picture that a paper carries, chosen and sent at once (slice A-08-08; `A08SheetComponents`,
// `A08Branding`, `A08MyPrint`; spec A-08 criteria 28, 31): checked here by its first bytes and size,
// so a refusal comes before a byte is sent, then the upload protocol. The server decides again and
// keeps only what it decoded. Nothing is kept on the device.
import { FILE_RULES } from '@shifa/contracts';
import type { PrintingKey } from '@shifa/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useShell } from '../../providers.tsx';
import { megabytes, sha256Of, typeOf } from '../files/formats.ts';
import { notTheirs } from '../files/queue-owner.ts';
import { cancelUpload, type SendOutcome, type SentFile, sendFile } from '../files/send-file.ts';

export type PrintPurpose = 'logo' | 'signature' | 'stamp';

export interface Refusal {
  key: PrintingKey;
  values?: Record<string, unknown>;
}

export type ImageUpload =
  | { kind: 'idle' }
  | { kind: 'sending'; percent: number }
  | { kind: 'refused'; why: Refusal };

const MAX = FILE_RULES.printImageMaxBytes;
export const MAX_MB = String(MAX / 1024 / 1024);
const TRIES = 3;
const REST_MS = 1500;

const oversize = (bytes: number): Refusal => ({
  key: 'refusedSize',
  values: { size: megabytes(bytes).replace(/\.0$/, ''), max: MAX_MB },
});

/** Why the file is not sent; its type when it may be. */
export async function checkPicture(
  file: File,
): Promise<{ mime: 'image/png' | 'image/jpeg' | 'image/webp' } | { why: Refusal }> {
  const mime = await typeOf(file);
  if (mime === 'heic') return { why: { key: 'refusedHeic' } };
  if (mime === null || mime === 'application/pdf') {
    const svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
    return { why: { key: svg ? 'refusedSvg' : 'refusedType' } };
  }
  if (file.size > MAX) return { why: oversize(file.size) };
  return { mime };
}

function refusalOf(outcome: SendOutcome, bytes: number): Refusal {
  if (outcome.kind !== 'refused') return { key: 'refusedLost' };
  if (outcome.code === 'file_too_large') return oversize(bytes);
  if (outcome.code === 'unsupported_type') return { key: 'refusedType' };
  if (outcome.code === 'upload_rate_limited') return { key: 'refusedBusy' };
  return { key: 'refusedUnreadable' };
}

export function usePrintImage(
  purpose: PrintPurpose,
  /** Arrived whole; `chosen` is the file as it was picked. */
  onSent: (sent: SentFile, chosen: File) => void | Promise<void>,
): { upload: ImageUpload; pick: (file: File) => void; clear: () => void } {
  const { shell } = useShell();
  const session = useSignedIn();
  const [upload, setUpload] = useState<ImageUpload>({ kind: 'idle' });
  const run = useRef<AbortController | null>(null);
  const arrived = useRef(onSent);
  arrived.current = onSent;
  const stop = useCallback(() => {
    run.current?.abort();
    run.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const send = async (file: File) => {
    stop();
    const owner = { tenantId: session?.tenantId ?? '', userId: session?.userId ?? '' };
    const mine = new AbortController();
    run.current = mine;
    const { signal } = mine;
    const say = (next: ImageUpload) => {
      if (!signal.aborted) setUpload(next);
    };
    say({ kind: 'sending', percent: 0 });
    try {
      const checked = await checkPicture(file);
      if ('why' in checked) {
        say({ kind: 'refused', why: checked.why });
        return;
      }
      const sha256 = await sha256Of(await file.arrayBuffer());
      let uploadId: string | null = null;
      let outcome: SendOutcome = { kind: 'stopped' };
      // A cut line goes on from where the server is.
      for (let tries = 0; tries < TRIES && !signal.aborted; tries += 1) {
        if (tries > 0) await new Promise((rest) => setTimeout(rest, REST_MS * tries));
        outcome = await sendFile(
          shell.api,
          // The name stays on the device: a paper has no use for it.
          { blob: file, mime: checked.mime, sha256, fileName: '', patientId: null, purpose },
          uploadId,
          {
            // Another clinic or member in this browser meanwhile: a signature never starts over there.
            notTheirs: () => notTheirs(shell.api, owner),
            onUpload: (id) => {
              uploadId = id;
              if (signal.aborted && id !== null) void cancelUpload(shell.api, id);
            },
            onOffset: (offset) => {
              say({ kind: 'sending', percent: Math.round((offset / file.size) * 100) });
            },
          },
          signal,
        );
        if (outcome.kind !== 'lost' && outcome.kind !== 'later') break;
      }
      if (signal.aborted) return;
      if (outcome.kind !== 'sent') {
        say({ kind: 'refused', why: refusalOf(outcome, file.size) });
        return;
      }
      await arrived.current(outcome.file, file);
      say({ kind: 'idle' });
    } catch {
      say({ kind: 'refused', why: { key: 'refusedUnreadable' } });
    }
  };
  return {
    upload,
    pick: (file) => void send(file),
    clear: () => {
      stop();
      setUpload({ kind: 'idle' });
    },
  };
}
