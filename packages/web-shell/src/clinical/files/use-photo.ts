// One photo of a form that waits for it (slice A-07-14; drawing `A07Extras`; spec A-07 criterion 57;
// gap 28): the paper of an expense, or with `patientId` one that belongs on a chart (a consent signed by
// hand, B-02-10). Chosen, made ready and sent at once, on from where it was cut; it
// lives with its form and is never kept on the device. The form reads `fileId` once it has arrived.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { type Chosen, useChosen } from './chosen.ts';
import { sha256Of } from './formats.ts';
import { cancelUpload, type SendOutcome, sendFile } from './send-file.ts';

/** Tries again by itself this many times while the network is there. */
const TRIES = 3;
const REST_MS = 2000;
const LONGEST_REST_MS = 10_000;

type Sending =
  | { kind: 'idle' }
  | { kind: 'sending'; offset: number }
  /** Cut: goes on when the connection is back. */
  | { kind: 'paused'; offset: number }
  | { kind: 'failed'; offset: number; code: string }
  | { kind: 'sent'; fileId: string };

export interface Photo {
  chosen: Chosen | null;
  sending: Sending;
  /** On its way: the form waits a moment for it. */
  waiting: boolean;
  /** Chosen, but it did not arrive: the form may go on without it. */
  missing: boolean;
  fileId: string | null;
  pick: (files: readonly File[]) => void;
  retry: () => void;
  remove: () => void;
}

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

export function usePhoto(patientId: string | null = null): Photo {
  const { shell } = useShell();
  const online = useOnline();
  const chosen = useChosen(1);
  const [sending, setSending] = useState<Sending>({ kind: 'idle' });
  const upload = useRef<string | null>(null);
  const run = useRef<AbortController | null>(null);
  const file = chosen.files[0] ?? null;

  const send = useCallback(
    async (one: Chosen) => {
      run.current?.abort();
      const stop = new AbortController();
      run.current = stop;
      const { signal } = stop;
      let offset = 0;
      const say = (next: Sending) => {
        if (!signal.aborted) setSending(next);
      };
      say({ kind: 'sending', offset });
      const sha256 = await sha256Of(await one.blob.arrayBuffer());
      let outcome: SendOutcome = { kind: 'stopped' };
      for (let tries = 1; tries <= TRIES && !signal.aborted; tries += 1) {
        const before = offset;
        outcome = await sendFile(
          shell.api,
          { blob: one.blob, mime: one.mime, sha256, fileName: one.name, patientId },
          upload.current,
          {
            onUpload: (id) => {
              if (signal.aborted) {
                // Given up while it was beginning.
                if (id !== null) void cancelUpload(shell.api, id);
              } else upload.current = id;
            },
            onOffset: (at) => {
              offset = at;
              say({ kind: 'sending', offset });
            },
          },
          signal,
        );
        if (outcome.kind !== 'lost' && outcome.kind !== 'later') break;
        if (outcome.kind === 'lost' && !navigator.onLine) break;
        // What moves forward is not counted against it.
        if (offset > before) tries = 0;
        const rest = outcome.kind === 'later' ? (outcome.afterMs ?? REST_MS) : REST_MS;
        if (tries < TRIES) await pause(Math.min(rest, LONGEST_REST_MS), signal);
      }
      if (outcome.kind === 'sent') say({ kind: 'sent', fileId: outcome.file.fileId });
      // Goes on by itself only when the line that comes back is this device's.
      else if (outcome.kind === 'lost' && !navigator.onLine) say({ kind: 'paused', offset });
      else if (outcome.kind === 'refused') say({ kind: 'failed', offset, code: outcome.code });
      else say({ kind: 'failed', offset, code: 'server' });
    },
    [shell, patientId],
  );

  const giveUp = useCallback(() => {
    run.current?.abort();
    run.current = null;
    if (upload.current !== null) void cancelUpload(shell.api, upload.current);
    upload.current = null;
    setSending({ kind: 'idle' });
  }, [shell]);

  // Ready (again, after a turn): sent as it is now.
  const ready = file?.state === 'ready' ? file : null;
  const sent = useRef<Blob | null>(null);
  useEffect(() => {
    if (ready === null || sent.current === ready.blob) return;
    sent.current = ready.blob;
    giveUp();
    void send(ready);
  }, [ready, send, giveUp]);

  const latest = useRef({ ready, sending });
  latest.current = { ready, sending };
  useEffect(() => {
    const now = latest.current;
    if (online && now.sending.kind === 'paused' && now.ready) void send(now.ready);
  }, [online, send]);
  useEffect(
    () => () => {
      run.current?.abort();
    },
    [],
  );

  const waiting = file?.state === 'preparing' || sending.kind === 'sending';
  const fileId = sending.kind === 'sent' && ready !== null ? sending.fileId : null;
  return {
    chosen: file,
    sending,
    waiting,
    missing: file !== null && !waiting && fileId === null,
    fileId,
    pick: (files) => {
      chosen.add(files.slice(0, 1));
    },
    retry: () => {
      if (ready !== null) void send(ready);
    },
    remove: () => {
      giveUp();
      sent.current = null;
      chosen.clear();
    },
  };
}
