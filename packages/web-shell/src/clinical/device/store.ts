// What a member wrote and the server has not taken yet (slice A-07-16; spec A-07 criteria 27, 39,
// 43, 58; ADR-0057), in IndexedDB, one database per clinic × member (`shifa-drafts:<tenant>:<user>`):
// the note of a visit (one row per visit, with the versions it was typed on), the vitals and
// diagnoses recorded without a connection (one row each, named by its `commandId`) and, since
// A-08-08, a prescription's draft (one row each, beside them: it goes by itself too) and, since
// B-01-05, what was recorded on the teeth of a visit (one row per visit, in its order). A row is closed
// with the member's key but for its id and its time. It leaves once the server has it, or when its
// member deletes it.
import type { Schemas } from '@shifa/api-client-ts';
import { type DBSchema, deleteDB, type IDBPDatabase, openDB } from 'idb';
import type { QueueOwner } from '../files/queue-store.ts';
import type { DraftContent, SaveRequest } from '../prescription/model.ts';
import type { KeptTeeth } from '../teeth/teeth-saver.ts';
import type { KeptNote } from '../visit/note-saver.ts';
import { type Box, sealJson, unsealJson } from './box.ts';

/** Why a row stopped until its member acts: `conflict`, or the server's code or reason. */
type Problem = string | null;

/** The note of the visit `id`. */
export interface KeptDraft {
  id: string;
  /** The last edit (ms). */
  at: number;
  patientName: string;
  note: KeptNote;
  problem: Problem;
}

interface WriteFacts {
  /** The `commandId`: sent twice, it is written once. */
  id: string;
  at: number;
  patientName: string;
  /** Null: the first set of an appointment, which opens its visit. */
  visitId: string | null;
  problem: Problem;
}
export type KeptVitals = WriteFacts & { kind: 'vitals'; body: Schemas['RecordVitalsRequest'] };
export type KeptDiagnosis = WriteFacts & {
  kind: 'diagnosis';
  visitId: string;
  named: Schemas['NamedDiagnosis'];
  body: Schemas['AddDiagnosisRequest'];
};
/** A prescription's draft as it was typed (A-08-08), over the version it was typed on. */
export interface KeptRx {
  content: DraftContent;
  version: number;
  /** What the server held at that version (`keyOf`). */
  savedKey: string;
  /** A save without an answer: the same one goes again. */
  command: { body: SaveRequest; key: string } | null;
  templateId: string | null;
}
/** The draft of the prescription `id`. */
export type KeptPrescription = WriteFacts & {
  kind: 'prescription';
  visitId: string;
  draft: KeptRx;
};
/** What was recorded on the teeth of `visitId`; its own id is `teethRow` of it. */
export type KeptTeethRow = WriteFacts & { kind: 'teeth'; visitId: string; teeth: KeptTeeth };
/** Apart from the visit's, which names its note. */
export const teethRow = (visitId: string) => `teeth:${visitId}`;
export type KeptWrite = KeptVitals | KeptDiagnosis | KeptPrescription | KeptTeethRow;

export interface DeviceView {
  /** The device keeps what is written without a connection. */
  ready: boolean;
  /** Notes kept, those of an open visit too. */
  drafts: readonly KeptDraft[];
  writes: readonly KeptWrite[];
}

interface Row {
  id: string;
  at: number;
  box: Box;
}
interface Schema extends DBSchema {
  drafts: { key: string; value: Row };
  writes: { key: string; value: Row };
}
type Db = IDBPDatabase<Schema>;
type TableName = 'drafts' | 'writes';

export interface Table<T> {
  /** Oldest first; one that does not open (another key, a damaged disk) is left out. */
  all: () => Promise<T[]>;
  get: (id: string) => Promise<T | null>;
  put: (row: T) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export interface DeviceStore {
  drafts: Table<KeptDraft>;
  writes: Table<KeptWrite>;
  clear: () => Promise<void>;
  close: () => void;
}

/** Kept rows nobody came back for are deleted after this long. */
export const KEEP_DAYS = 30;
const oldest = (now = Date.now()) => now - KEEP_DAYS * 24 * 60 * 60_000;

export const DRAFTS_PREFIX = 'shifa-drafts:';
export const draftsName = ({ tenantId, userId }: QueueOwner) =>
  `${DRAFTS_PREFIX}${tenantId}:${userId}`;

function tableOf<T extends { id: string; at: number }>(
  db: Db,
  key: CryptoKey,
  name: TableName,
): Table<T> {
  const place = (id: string) => `${name}:${id}`;
  const open = async ({ id, at, box }: Row): Promise<T | null> => {
    try {
      return { ...(await unsealJson<Omit<T, 'id' | 'at'>>(key, place(id), box)), id, at } as T;
    } catch {
      return null;
    }
  };
  return {
    all: async () => {
      const kept: T[] = [];
      for (const row of await db.getAll(name)) {
        const opened = await open(row);
        if (opened !== null) kept.push(opened);
        // Not even its member opens it any more.
        else if (row.at < oldest()) await db.delete(name, row.id);
      }
      return kept.sort((a, b) => a.at - b.at);
    },
    get: async (id) => {
      const row = await db.get(name, id);
      return row ? open(row) : null;
    },
    put: async ({ id, at, ...rest }) => {
      await db.put(name, { id, at, box: await sealJson(key, place(id), rest) });
    },
    remove: (id) => db.delete(name, id),
  };
}

/** Null where the browser keeps nothing. */
export async function openDeviceStore(
  owner: QueueOwner,
  key: CryptoKey,
): Promise<DeviceStore | null> {
  try {
    const db = await openDB<Schema>(draftsName(owner), 1, {
      upgrade(made) {
        made.createObjectStore('drafts', { keyPath: 'id' });
        made.createObjectStore('writes', { keyPath: 'id' });
      },
    });
    return {
      drafts: tableOf<KeptDraft>(db, key, 'drafts'),
      writes: tableOf<KeptWrite>(db, key, 'writes'),
      clear: async () => {
        const tx = db.transaction(['drafts', 'writes'], 'readwrite');
        void tx.objectStore('drafts').clear();
        void tx.objectStore('writes').clear();
        await tx.done;
      },
      close: () => {
        db.close();
      },
    };
  } catch {
    return null;
  }
}

/**
 * Deletes the stores of any member that hold nothing newer than `KEEP_DAYS`: they cannot be opened
 * without their member, and nobody else can clear them; and at once those of A-07-14, whose key
 * lies beside the files. `mine` are left alone, and so is an empty one: another tab may be about to
 * write in it.
 */
export async function dropOldStores(
  prefixes: readonly string[],
  mine: readonly string[],
  now = Date.now(),
): Promise<void> {
  if (typeof indexedDB.databases !== 'function') return;
  for (const { name } of await indexedDB.databases()) {
    if (!name || mine.includes(name) || !prefixes.some((p) => name.startsWith(p))) continue;
    try {
      const db = await openDB(name);
      const times: number[] = [];
      for (const table of ['drafts', 'writes', 'files']) {
        if (!db.objectStoreNames.contains(table)) continue;
        for (const row of (await db.getAll(table)) as { at: number }[]) times.push(row.at);
      }
      const keyBeside = db.objectStoreNames.contains('keys');
      db.close();
      if (keyBeside || (times.length > 0 && times.every((at) => at < oldest(now))))
        void deleteDB(name).catch(() => undefined);
    } catch {
      // Open elsewhere with another version: the next session looks again.
    }
  }
}
