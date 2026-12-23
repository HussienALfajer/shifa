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
