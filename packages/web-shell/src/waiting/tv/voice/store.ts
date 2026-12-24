// What a speaking screen keeps on the device (slice A-10-04; spec A-10 criteria 12, 19, 21): the
// clips by their SHA-256, the play list in use and the one being downloaded, and what it did with
// the calls until the server took it. IndexedDB, one store for the browser: the pack is the same
// for every clinic; of a clinic it holds a branch's id and calls' ids, and nothing of a patient. Where the browser refuses storage the
// same store lives in memory: the screen speaks until it is reloaded.
import type { CallReport, PlayList } from '@shifa/contracts';
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';

export const VOICE_STORE = 'shifa-voice';
const VERSION = 1;

export interface StoredPack {
  list: PlayList;
  /** Of the list, to ask for it again without its body. */
  etag: string | null;
}

export type PackSlot = 'current' | 'next';

/** Whose results: the paired screen's, or a branch's reception window. */
export type ReportScope = string;
export const DEVICE_SCOPE: ReportScope = 'device';

interface StoredReport {
  scope: ReportScope;
  report: CallReport;
}

export interface VoiceStore {
  /** The hashes of the clips held. */
  held: () => Promise<Set<string>>;
  clip: (sha256: string) => Promise<ArrayBuffer | undefined>;
  putClip: (sha256: string, bytes: ArrayBuffer) => Promise<void>;
  dropClips: (hashes: readonly string[]) => Promise<void>;
  pack: (slot: PackSlot) => Promise<StoredPack | undefined>;
  setPack: (slot: PackSlot, pack: StoredPack | null) => Promise<void>;
  /** Kept once per call: the first word on it stands. */
  addReport: (scope: ReportScope, report: CallReport) => Promise<void>;
  reports: (scope: ReportScope) => Promise<CallReport[]>;
  dropReports: (scope: ReportScope, callIds: readonly string[]) => Promise<void>;
}

interface Schema extends DBSchema {
  clips: { key: string; value: ArrayBuffer };
  packs: { key: PackSlot; value: StoredPack };
  reports: { key: [string, string]; value: StoredReport };
}

function memoryStore(): VoiceStore {
  const clips = new Map<string, ArrayBuffer>();
  const packs = new Map<PackSlot, StoredPack>();
  const reports = new Map<string, StoredReport>();
  const key = (scope: string, callId: string) => `${scope} ${callId}`;
  return {
    held: () => Promise.resolve(new Set(clips.keys())),
    clip: (sha256) => Promise.resolve(clips.get(sha256)),
    putClip: (sha256, bytes) => {
      clips.set(sha256, bytes);
      return Promise.resolve();
    },
    dropClips: (hashes) => {
      for (const hash of hashes) clips.delete(hash);
      return Promise.resolve();
    },
    pack: (slot) => Promise.resolve(packs.get(slot)),
    setPack: (slot, pack) => {
      if (pack === null) packs.delete(slot);
      else packs.set(slot, pack);
      return Promise.resolve();
    },
    addReport: (scope, report) => {
      const at = key(scope, report.callId);
      if (!reports.has(at)) reports.set(at, { scope, report });
      return Promise.resolve();
    },
    reports: (scope) =>
      Promise.resolve([...reports.values()].flatMap((r) => (r.scope === scope ? [r.report] : []))),
    dropReports: (scope, callIds) => {
      for (const callId of callIds) reports.delete(key(scope, callId));
      return Promise.resolve();
    },
  };
}

function databaseStore(db: IDBPDatabase<Schema>): VoiceStore {
  return {
    held: async () => new Set(await db.getAllKeys('clips')),
    clip: (sha256) => db.get('clips', sha256),
    putClip: async (sha256, bytes) => {
      await db.put('clips', bytes, sha256);
    },
    dropClips: async (hashes) => {
      const tx = db.transaction('clips', 'readwrite');
      await Promise.all(hashes.map((hash) => tx.store.delete(hash)));
      await tx.done;
    },
    pack: (slot) => db.get('packs', slot),
    setPack: async (slot, pack) => {
      if (pack === null) await db.delete('packs', slot);
      else await db.put('packs', pack, slot);
    },
    addReport: async (scope, report) => {
      const tx = db.transaction('reports', 'readwrite');
      if (!(await tx.store.get([scope, report.callId]))) {
        await tx.store.put({ scope, report }, [scope, report.callId]);
      }
      await tx.done;
    },
    reports: async (scope) =>
      (await db.getAll('reports', IDBKeyRange.bound([scope], [scope, []])))
        .map((r) => r.report)
        .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
    dropReports: async (scope, callIds) => {
      const tx = db.transaction('reports', 'readwrite');
      await Promise.all(callIds.map((callId) => tx.store.delete([scope, callId])));
      await tx.done;
    },
  };
}

/** The device is no screen any more: what the next pairing sends is its own. */
export async function forgetReports(opened: Promise<VoiceStore>, scope: ReportScope) {
  try {
    const store = await opened;
    const kept = await store.reports(scope);
    await store.dropReports(
      scope,
      kept.map((r) => r.callId),
    );
  } catch {
    // They go by themselves within a day.
  }
}

/** Opens the browser's store, or one in memory where the browser refuses it. */
export async function openVoiceStore(): Promise<VoiceStore> {
  try {
    const db: IDBPDatabase<Schema> = await openDB<Schema>(VOICE_STORE, VERSION, {
      upgrade(created) {
        created.createObjectStore('clips');
        created.createObjectStore('packs');
        created.createObjectStore('reports');
      },
      blocking() {
        db.close();
      },
    });
    return databaseStore(db);
  } catch {
    return memoryStore();
  }
}
