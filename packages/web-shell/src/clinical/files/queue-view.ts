// What the upload queue shows of itself (slice A-07-14): its files with their state, for the dialog's
// rows and the tray in the top bar.
import type { QueuedFile, QueuedMeta } from './queue-store.ts';

export type FileState =
  /** Its turn has not come. */
  | 'waiting'
  | 'uploading'
  /** Cut: goes on by itself. */
  | 'paused'
  /** Waits for its member (`file.failed`). */
  | 'failed'
  | 'done';

export interface QueueFileView {
  file: QueuedFile;
  state: FileState;
  /** Bytes the server confirmed. */
  offset: number;
  /** Where it went on from after a cut, or null. */
  resumedFrom: number | null;
}

export interface QueueView {
  files: readonly QueueFileView[];
  /** False when the browser keeps nothing: closing the page loses them. */
  durable: boolean;
}

/** How far a file is, as this page saw it. */
export interface Live {
  offset: number;
  resumedFrom: number | null;
  /** The most it ever reached: a file sent again from the start makes no progress until there. */
  furthest: number;
}

/** What waits and what was just sent, in the order chosen. `cut`: the line is, or the session. */
export function shownOf(
  files: readonly QueuedFile[],
  done: Iterable<QueuedFile>,
  live: ReadonlyMap<string, Live>,
  activeId: string | undefined,
  cut: boolean,
): QueueFileView[] {
  const stateOf = (file: QueuedFile, offset: number): FileState => {
    if (file.failed !== null) return 'failed';
    if (file.id === activeId) return 'uploading';
    return cut && offset > 0 ? 'paused' : 'waiting';
  };
  const waiting = files.map((file): QueueFileView => {
    const seen = live.get(file.id);
    const offset = seen?.offset ?? file.offset;
    return { file, state: stateOf(file, offset), offset, resumedFrom: seen?.resumedFrom ?? null };
  });
  const sent = [...done].map(
    (file): QueueFileView => ({ file, state: 'done', offset: file.size, resumedFrom: null }),
  );
  return [...waiting, ...sent].sort((a, b) => a.file.at - b.file.at || a.file.seq - b.file.seq);
}

/** The files chosen together are all in the chart. */
export interface Finished {
  patientId: string;
  patientName: string;
  count: number;
  first: QueuedMeta;
}

export const percentOf = (offset: number, size: number) =>
  size === 0 ? 0 : Math.min(100, Math.floor((offset / size) * 100));

/** Of the files still to go and those just sent beside them. */
export function progressOf(files: readonly QueueFileView[]) {
  const moving = files.filter((f) => f.state !== 'failed');
  const sum = (of: (f: QueueFileView) => number) => moving.reduce((all, f) => all + of(f), 0);
  const done = moving.filter((f) => f.state === 'done').length;
  return {
    percent: percentOf(
      sum((f) => f.offset),
      sum((f) => f.file.size),
    ),
    total: moving.length,
    /** The one on its way, counted from 1. */
    current: Math.min(moving.length, done + 1),
    waiting: moving.length - done,
    failed: files.length - moving.length,
  };
}
