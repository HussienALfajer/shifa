// The device's upload queue (slice A-07-14; spec A-07 criteria 23, 52, 58; the screen contract's
// «Offline queued» row): the files a member attached and the server has not taken yet, in IndexedDB,
// one database per clinic × member (`shifa-uploads:<tenant>:<user>`), opened only in a session of
// that member there. A file and everything that says whose it is (patient, file name, type, date,
// visit) are kept encrypted (AES-GCM) under the member's own key, which the server gives to their
// session only and this page never writes down (A-07-16, ADR-0057); the rest is ids and numbers. A
// file leaves once it is attached or its member removes it. Where the browser refuses storage the
// queue lives in memory: `durable` is then false.
import type { Schemas } from '@shifa/api-client-ts';
import { type DBSchema, deleteDB, type IDBPDatabase, openDB } from 'idb';
import { type Box, seal, sealJson, unseal, unsealJson } from '../device/box.ts';
import type { Mime } from './formats.ts';

export type AttachmentType = Schemas['AttachmentType'];

export interface QueueOwner {
  tenantId: string;
  userId: string;
}

/** The visit the file goes to: one of the chart's, none, or the one the patient is in now. */
export type VisitChoice = { kind: 'visit'; id: string } | { kind: 'none' } | { kind: 'now' };

/** What says whose the file is: encrypted. */
export interface QueuedMeta {
  patientId: string;
  patientName: string;
  fileName: string;
  mime: Mime;
  sha256: string;
  pages: number | null;
  type: AttachmentType;
  paperDate: string;
  /** The teeth the picture shows, where the clinic has a dental chart. */
  teeth?: number[];
  visit: VisitChoice;
  /** «اليوم 10:40 · د. …», for the words after it is sent. */
  visitWords: string | null;
  /** The same attaching sent twice is one. */
  commandId: string;
}

/** Why a file stopped until its member acts. */
export interface QueuedFailure {
  code: string;
  limit: number | null;
}

/** Ids and numbers only. */
export interface QueuedRow {
  id: string;
  /** The files chosen together. */
  batch: string;
  /** The order they go in. */
  seq: number;
  /** When it was queued (ms). */
  at: number;
  size: number;
  uploadId: string | null;
  /** Sent whole, not attached yet. */
  fileId: string | null;
  offset: number;
  failed: QueuedFailure | null;
}

export type QueuedFile = QueuedRow & QueuedMeta;

export interface NewFile {
  row: QueuedRow;
  meta: QueuedMeta;
  bytes: ArrayBuffer;
}

export interface UploadStore {
  /** False when it lives in this page only. */
  durable: boolean;
  all: () => Promise<QueuedFile[]>;
  add: (files: readonly NewFile[]) => Promise<void>;
  patch: (id: string, change: Partial<QueuedRow>) => Promise<void>;
  bytes: (id: string) => Promise<ArrayBuffer | null>;
  remove: (id: string) => Promise<void>;
  close: () => void;
}

interface Schema extends DBSchema {
  files: { key: string; value: QueuedRow & { box: Box } };
  bytes: { key: string; value: Box };
}
type Db = IDBPDatabase<Schema>;

export const PREFIX = 'shifa-uploads:';
export const queueName = ({ tenantId, userId }: QueueOwner) => `${PREFIX}${tenantId}:${userId}`;

const open = (owner: QueueOwner): Promise<Db> =>
  openDB<Schema>(queueName(owner), 2, {
    upgrade(db, old) {
      // The first ones kept their key beside the files (before A-07-16): nothing of them stays.
      if (old > 0) for (const name of [...db.objectStoreNames]) db.deleteObjectStore(name);
      db.createObjectStore('files', { keyPath: 'id' });
      db.createObjectStore('bytes');
    },
  });

const bySeq = (a: QueuedRow, b: QueuedRow) => a.at - b.at || a.seq - b.seq;

async function openDevice(owner: QueueOwner, key: CryptoKey): Promise<UploadStore> {
  const db = await open(owner);
  return {
    durable: true,
    all: async () => {
      const found: QueuedFile[] = [];
      for (const { box, ...row } of await db.getAll('files')) {
        try {
          found.push({ ...row, ...(await unsealJson<QueuedMeta>(key, `meta:${row.id}`, box)) });
        } catch {
          // Damaged on the disk, or the server's key changed: nobody can read it any more.
          await db.delete('files', row.id);
          await db.delete('bytes', row.id);
        }
      }
      return found.sort(bySeq);
    },
    add: async (files) => {
      const boxes = await Promise.all(
        files.map(async ({ row, meta, bytes }) => ({
          row,
          box: await sealJson(key, `meta:${row.id}`, meta),
          bytes: await seal(key, `bytes:${row.id}`, bytes),
        })),
      );
      // All of them or none: the dialog says which.
      const tx = db.transaction(['files', 'bytes'], 'readwrite');
      for (const { row, box, bytes } of boxes) {
        void tx.objectStore('files').put({ ...row, box });
        void tx.objectStore('bytes').put(bytes, row.id);
      }
      await tx.done;
    },
    patch: async (id, change) => {
      const tx = db.transaction('files', 'readwrite');
      const row = await tx.store.get(id);
      if (row) await tx.store.put({ ...row, ...change });
      await tx.done;
    },
    bytes: async (id) => {
      const box = await db.get('bytes', id);
      return box ? unseal(key, `bytes:${id}`, box).catch(() => null) : null;
    },
    remove: async (id) => {
      const tx = db.transaction(['files', 'bytes'], 'readwrite');
      void tx.objectStore('files').delete(id);
      void tx.objectStore('bytes').delete(id);
      await tx.done;
    },
    close: () => {
      db.close();
    },
  };
}

function openMemory(): UploadStore {
  const files = new Map<string, NewFile>();
  return {
    durable: false,
    all: () =>
      Promise.resolve(
        [...files.values()].map(({ row, meta }) => ({ ...row, ...meta })).sort(bySeq),
      ),
    add: (added) => {
      for (const file of added) files.set(file.row.id, file);
      return Promise.resolve();
    },
    patch: (id, change) => {
      const file = files.get(id);
      if (file) files.set(id, { ...file, row: { ...file.row, ...change } });
      return Promise.resolve();
    },
    bytes: (id) => Promise.resolve(files.get(id)?.bytes ?? null),
    remove: (id) => {
      files.delete(id);
      return Promise.resolve();
    },
    close: () => {
      files.clear();
    },
  };
}

/** `key`: the member's own (`device/key.ts`); without one the queue lives in this page. */
export async function openUploadStore(
  owner: QueueOwner,
  key: CryptoKey | null,
): Promise<UploadStore> {
  if (key === null) return openMemory();
  try {
    return await openDevice(owner, key);
  } catch {
    return openMemory();
  }
}

async function exists(owner: QueueOwner): Promise<boolean> {
  if (typeof indexedDB.databases !== 'function') return true;
  return (await indexedDB.databases()).some(({ name }) => name === queueName(owner));
}

/** How many files the member still has waiting on this device in this clinic (the sign-out warning). */
export async function uploadsWaiting(owner: QueueOwner): Promise<number> {
  try {
    // Never made by asking.
    if (!(await exists(owner))) return 0;
    const db = await open(owner);
    const count = await db.count('files');
    db.close();
    return count;
  } catch {
    return 0;
  }
}

/** Deletes the member's waiting files in this clinic, whatever they are. Never throws. */
export async function clearUploads(owner: QueueOwner): Promise<void> {
  try {
    if (!(await exists(owner))) return;
    // Emptied first, and its deletion not waited for: a tab that still has it open holds that up.
    const db = await open(owner);
    const tx = db.transaction(['files', 'bytes'], 'readwrite');
    void tx.objectStore('files').clear();
    void tx.objectStore('bytes').clear();
    await tx.done;
    db.close();
    void deleteDB(queueName(owner)).catch(() => undefined);
  } catch {
    // Storage blocked: nothing is kept there.
  }
}
