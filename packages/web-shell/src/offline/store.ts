// The reception device's store (slice A-05-13; spec A-05 criterion 21, "Data and privacy"): the
// branch's today in IndexedDB through `idb`, one database per clinic × branch × member
// (`shifa-offline:<tenant>:<branch>:<user>`), so a shared reception PC never shows one member's
// outbox to another and a branch switch never mixes days. Stores: `meta` (cursor, day, zone,
// snapshot time, device, time offline), the server's rows as the last pull left them (`cards`,
// `appointments`, `patients`, `doctors`, `rooms`, `types`, `settings`, `counters`), the `outbox`
// (by sequence: the order reception made the changes), the upload's `results` (kept for
// «بعد المزامنة», A-05-16) and the `provisional` numbers minted here. The server's rows are never
// edited locally: the offline day is them with the outbox applied on top (`local-day.ts`), so a
// pull never loses a pending command. Lifetime: today and this branch only; deleted at sign-out
// and when the person, clinic or branch changes, unless commands are still pending (A-05-16 warns
// first); a 401 keeps it.
import type { Schemas } from '@shifa/api-client-ts';
import { type DBSchema, deleteDB, type IDBPDatabase, openDB } from 'idb';

export type OfflineSnapshot = Schemas['OfflineSnapshot'];
export type OfflineChanges = Schemas['OfflineChanges'];
export type OfflineCommand = Schemas['OfflineCommand'];
export type OfflineCommandResult = Schemas['OfflineCommandResult'];
export type StoredCard = Schemas['QueueCard'];
export type StoredAppointment = Schemas['OfflineAppointment'];
export type StoredPatient = Schemas['OfflinePatient'];
export type StoredCounter = Schemas['OfflineCounter'];
export type StoredSettings = Schemas['OfflineSettings'];

const PREFIX = 'shifa-offline:';
const VERSION = 1;

export interface StoreKey {
  tenantId: string;
  branchId: string;
  userId: string;
}

export const storeName = (key: StoreKey) =>
  `${PREFIX}${key.tenantId}:${key.branchId}:${key.userId}`;

export interface StoreMeta {
  cursor: string;
  /** The branch day the rows are of. */
  date: string;
  timeZone: string;
  /** The server's `now` of the last snapshot, and when the device took it (ms). */
  snapshotNow: string;
  snapshotAt: number;
  /** The device bound when the snapshot was taken. */
  deviceId: string | null;
  /** The earliest end of a card's occurrence after the snapshot: a fresh one is due then. */
  nextSnapshotAt: string | null;
  /** The server's `now` of the last answered pull and when it came (ms): the offline clock. */
  pulledNow: string;
  pulledAt: number;
}

/** What the outbox shows of a command besides the command (its number as printed). */
export interface CommandView {
  /** «م17», «14», or null when the command has no number. */
  number: string | null;
}

export interface OutboxEntry {
  seq: number;
  command: OfflineCommand;
  view: CommandView;
  /** When the device queued it (ms). */
  queuedAt: number;
}

export interface StoredResult {
  commandId: string;
  /** The command's place in the outbox (the results read in the order made). */
  seq: number;
  command: OfflineCommand;
  view: CommandView;
  result: OfflineCommandResult;
  /** When the server's answer landed (ms). */
  at: number;
}

interface Schema extends DBSchema {
  meta: { key: string; value: StoreMeta };
  cards: { key: string; value: StoredCard };
  appointments: { key: string; value: StoredAppointment };
  patients: { key: string; value: StoredPatient };
  doctors: { key: string; value: Schemas['QueueDoctor'] };
  rooms: { key: string; value: Schemas['OfflineRoom'] };
  types: { key: string; value: Schemas['OfflineType'] };
  settings: { key: string; value: StoredSettings };
  counters: { key: string; value: StoredCounter };
  outbox: { key: number; value: Omit<OutboxEntry, 'seq'> & { seq?: number } };
  results: { key: string; value: StoredResult };
  /** `ticket:<queueId>` → the last number minted; `file` → the last file number. */
  provisional: { key: string; value: number };
}

export type OfflineDb = IDBPDatabase<Schema>;

/** The server's rows (cleared by a snapshot). */
const SERVER_ROWS = [
  'cards',
  'appointments',
  'patients',
  'doctors',
  'rooms',
  'types',
  'settings',
  'counters',
] as const;

export async function openStore(key: StoreKey): Promise<OfflineDb> {
  const db: OfflineDb = await openDB<Schema>(storeName(key), VERSION, {
    upgrade(store) {
      store.createObjectStore('meta');
      store.createObjectStore('cards', { keyPath: 'queueId' });
      store.createObjectStore('appointments', { keyPath: 'id' });
      store.createObjectStore('patients', { keyPath: 'id' });
      store.createObjectStore('doctors', { keyPath: 'memberId' });
      store.createObjectStore('rooms', { keyPath: 'id' });
      store.createObjectStore('types', { keyPath: 'id' });
      store.createObjectStore('settings');
      store.createObjectStore('counters', { keyPath: 'queueId' });
      store.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
      store.createObjectStore('results', { keyPath: 'commandId' });
      store.createObjectStore('provisional');
    },
    // Another tab signing out deletes the database: let it, instead of blocking the delete.
    blocking() {
      db.close();
    },
  });
  return db;
}

export async function deleteStore(key: StoreKey): Promise<void> {
  await deleteDB(storeName(key));
}

export async function readMeta(db: OfflineDb): Promise<StoreMeta | undefined> {
  return db.get('meta', 'meta');
}

export async function writeMeta(db: OfflineDb, patch: Partial<StoreMeta>): Promise<void> {
  const tx = db.transaction('meta', 'readwrite');
  const held = await tx.store.get('meta');
  if (held) await tx.store.put({ ...held, ...patch }, 'meta');
  await tx.done;
}

/** The first end of an occurrence still ahead at the snapshot (the next shift's card is due). */
function nextEnd(snapshot: OfflineSnapshot): string | null {
  const now = Date.parse(snapshot.now);
  const ends = snapshot.cards
    .map((c) => c.occurrence.end)
    .filter((end) => Date.parse(end) > now)
    .sort();
  return ends[0] ?? null;
}

/**
 * Only the phone's last digits are kept (the search's need; security review L1): the device never
 * holds a full number.
 */
const PHONE_TAIL = 6;
const phoneTail = (p: StoredPatient): StoredPatient => ({
  ...p,
  contactPhone: p.contactPhone.slice(-PHONE_TAIL),
});

/** Replaces the server's rows with a snapshot (the outbox, results and minted numbers stay). */
export async function putSnapshot(
  db: OfflineDb,
  snapshot: OfflineSnapshot,
  at = Date.now(),
): Promise<void> {
  const tx = db.transaction([...SERVER_ROWS, 'meta', 'results', 'provisional'], 'readwrite');
  await Promise.all(SERVER_ROWS.map((name) => tx.objectStore(name).clear()));
  // Another day: nothing of the day before stays (its results and minted numbers included).
  const held = await tx.objectStore('meta').get('meta');
  if (held && held.date !== snapshot.date) {
    await tx.objectStore('results').clear();
    await tx.objectStore('provisional').clear();
  }
  for (const card of snapshot.cards) await tx.objectStore('cards').put(card);
  for (const row of snapshot.appointments) await tx.objectStore('appointments').put(row);
  for (const row of snapshot.patients) await tx.objectStore('patients').put(phoneTail(row));
  for (const row of snapshot.doctors) await tx.objectStore('doctors').put(row);
  for (const row of snapshot.rooms) await tx.objectStore('rooms').put(row);
  for (const row of snapshot.types) await tx.objectStore('types').put(row);
  for (const row of snapshot.counters) await tx.objectStore('counters').put(row);
  await tx.objectStore('settings').put(snapshot.settings, 'settings');
  await tx.objectStore('meta').put(
    {
      cursor: snapshot.cursor,
      date: snapshot.date,
      timeZone: snapshot.timeZone,
      snapshotNow: snapshot.now,
      snapshotAt: at,
      deviceId: snapshot.deviceId,
      nextSnapshotAt: nextEnd(snapshot),
      pulledNow: snapshot.now,
      pulledAt: at,
    },
    'meta',
  );
  await tx.done;
}

/** Applies a changes answer in commit order: whole rows replaced or deleted; the cursor moved. */
export async function applyChanges(
  db: OfflineDb,
  answer: OfflineChanges,
  at = Date.now(),
): Promise<void> {
  const tx = db.transaction(['cards', 'appointments', 'patients', 'counters', 'meta'], 'readwrite');
  for (const change of answer.changes) {
    if (change.entity === 'appointment') {
      const rows = tx.objectStore('appointments');
      if (change.op === 'delete' || change.data === null) await rows.delete(change.id);
      else await rows.put(change.data as StoredAppointment);
    } else if (change.entity === 'patient') {
      const rows = tx.objectStore('patients');
      if (change.op === 'delete' || change.data === null) await rows.delete(change.id);
      else await rows.put(phoneTail(change.data as StoredPatient));
    } else {
      // A doctor's card and counters replace the doctor's (the member's id).
      const cards = tx.objectStore('cards');
      for (const card of await cards.getAll()) {
        if (card.doctor.memberId === change.id) await cards.delete(card.queueId);
      }
      const counters = tx.objectStore('counters');
      for (const counter of await counters.getAll()) {
        if (counter.memberId === change.id) await counters.delete(counter.queueId);
      }
      const day = change.op === 'delete' ? null : (change.data as Schemas['OfflineDoctorDay']);
      if (day?.card) await cards.put(day.card);
      for (const counter of day?.counters ?? []) await counters.put(counter);
    }
  }
  const meta = tx.objectStore('meta');
  const held = await meta.get('meta');
  if (held) {
    await meta.put({ ...held, cursor: answer.cursor, pulledNow: answer.now, pulledAt: at }, 'meta');
  }
  await tx.done;
}

/** The server's rows as the last pull left them; null before the first snapshot. */
export interface StoredDay {
  meta: StoreMeta;
  cards: StoredCard[];
  appointments: StoredAppointment[];
  patients: StoredPatient[];
  doctors: Schemas['QueueDoctor'][];
  rooms: Schemas['OfflineRoom'][];
  types: Schemas['OfflineType'][];
  settings: StoredSettings;
  counters: StoredCounter[];
}

export async function readStored(db: OfflineDb): Promise<StoredDay | null> {
  const tx = db.transaction([...SERVER_ROWS, 'meta'], 'readonly');
  const meta = await tx.objectStore('meta').get('meta');
  const settings = await tx.objectStore('settings').get('settings');
  if (!meta || !settings) return null;
  const [cards, appointments, patients, doctors, rooms, types, counters] = await Promise.all([
    tx.objectStore('cards').getAll(),
    tx.objectStore('appointments').getAll(),
    tx.objectStore('patients').getAll(),
    tx.objectStore('doctors').getAll(),
    tx.objectStore('rooms').getAll(),
    tx.objectStore('types').getAll(),
    tx.objectStore('counters').getAll(),
  ]);
  return { meta, cards, appointments, patients, doctors, rooms, types, settings, counters };
}

// ---------------------------------------------------------------------------------------------
// The outbox

/** Puts a command at the end of the outbox; its sequence. */
export async function enqueue(
  db: OfflineDb,
  command: OfflineCommand,
  view: CommandView,
  at = Date.now(),
): Promise<number> {
  return db.add('outbox', { command, view, queuedAt: at });
}

export async function pendingCommands(db: OfflineDb, limit?: number): Promise<OutboxEntry[]> {
  const rows = await db.getAll('outbox', undefined, limit);
  return rows.flatMap((row) => (row.seq === undefined ? [] : [{ ...row, seq: row.seq }]));
}

export const outboxCount = (db: OfflineDb) => db.count('outbox');

/** Stores the server's results and removes their commands from the outbox, in one transaction. */
export async function settle(
  db: OfflineDb,
  sent: readonly OutboxEntry[],
  results: readonly OfflineCommandResult[],
  at = Date.now(),
): Promise<number> {
  const byId = new Map(results.map((r) => [r.commandId, r]));
  const tx = db.transaction(['outbox', 'results'], 'readwrite');
  let settled = 0;
  for (const entry of sent) {
    const result = byId.get(entry.command.commandId);
    if (!result) continue;
    await tx.objectStore('results').put({
      commandId: entry.command.commandId,
      seq: entry.seq,
      command: entry.command,
      view: entry.view,
      result,
      at,
    });
    await tx.objectStore('outbox').delete(entry.seq);
    settled += 1;
  }
  await tx.done;
  return settled;
}

export async function resultsOf(db: OfflineDb): Promise<StoredResult[]> {
  return (await db.getAll('results')).sort((a, b) => a.at - b.at || a.seq - b.seq);
}

// ---------------------------------------------------------------------------------------------
// Lifetime

/**
 * Keeps only what a store with pending commands needs until its member signs in again (the
 * outbox, the numbers minted and the meta): today's rows and the results go (security review
 * M2); the next sign-in pulls the day again.
 */
async function trimToOutbox(db: OfflineDb): Promise<void> {
  const tx = db.transaction([...SERVER_ROWS, 'results'], 'readwrite');
  await Promise.all(
    [...SERVER_ROWS, 'results' as const].map((name) => tx.objectStore(name).clear()),
  );
  await tx.done;
}

/**
 * At sign-out: the store is deleted unless commands are pending (A-05-16 warns about those
 * first); a kept one is trimmed to its outbox.
 */
export async function closeForSignOut(key: StoreKey): Promise<'deleted' | 'kept'> {
  const db = await openStore(key);
  const pending = await outboxCount(db);
  if (pending > 0) await trimToOutbox(db);
  db.close();
  if (pending > 0) return 'kept';
  await deleteStore(key);
  return 'deleted';
}

/**
 * At a deliberate sign-out: every store of the person on this browser (any clinic or branch) is
 * deleted unless commands are pending in it. Never throws (storage blocked: nothing to delete).
 */
export async function closeStoresOf(userId: string): Promise<void> {
  try {
    if (typeof indexedDB.databases !== 'function') return;
    for (const { name } of await indexedDB.databases()) {
      if (!name?.startsWith(PREFIX) || !name.endsWith(`:${userId}`)) continue;
      const [tenantId = '', branchId = ''] = name.slice(PREFIX.length).split(':');
      await closeForSignOut({ tenantId, branchId, userId });
    }
  } catch {
    // Nothing kept, or the browser refuses storage: nothing to delete.
  }
}

/**
 * The stores of another person, clinic or branch on this browser: deleted when their outbox is
 * empty; one with pending commands is trimmed to its outbox and waits for its own member to sign
 * in and send them.
 */
export async function dropOtherStores(current: StoreKey): Promise<void> {
  if (typeof indexedDB.databases !== 'function') return;
  const mine = storeName(current);
  for (const { name } of await indexedDB.databases()) {
    if (!name?.startsWith(PREFIX) || name === mine) continue;
    const db = await openDB<Schema>(name);
    const empty = !db.objectStoreNames.contains('outbox') || (await db.count('outbox')) === 0;
    if (!empty && db.objectStoreNames.contains('results')) await trimToOutbox(db);
    db.close();
    if (empty) await deleteDB(name);
  }
}
