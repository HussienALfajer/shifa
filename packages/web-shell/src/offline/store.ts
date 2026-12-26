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
// and when the person, clinic or branch changes, unless commands are still pending or cash the
// server refused waits for review (cut to what names it, a week at most; a sign-out the person
// chose warns first and deletes them once confirmed, A-05-16); so too at the next load of a browser
// that was closed instead, when nobody or somebody else is signed in (`dropLeftStores`; with nobody
// signed in, refusals nobody has seen stay until the day ends).
import type { Schemas } from '@shifa/api-client-ts';
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import { type DBSchema, deleteDB, type IDBPDatabase, openDB } from 'idb';
import { todayIn } from '../appointments/time.ts';
import { BILLING_COMMANDS, cutMoney, unsettledMoney } from './after-sync-billing.ts';
import {
  applyBillingChange,
  BILLING_ENTITIES,
  type BillingView,
  createBillingStores,
  type InvoiceBrief,
  putBilling,
  type StoredBillingBlock,
  type StoredInvoice,
} from './billing-store.ts';

export type OfflineSnapshot = Schemas['OfflineSnapshot'];
export type OfflineChanges = Schemas['OfflineChanges'];
export type OfflineCommand = Schemas['OfflineCommand'];
export type OfflineCommandResult = Schemas['OfflineCommandResult'];
export type StoredCard = Schemas['QueueCard'];
export type StoredAppointment = Schemas['OfflineAppointment'];
export type StoredPatient = Schemas['OfflinePatient'];
export type StoredCounter = Schemas['OfflineCounter'];
export type StoredSettings = Schemas['OfflineSettings'];

export const STORE_PREFIX = 'shifa-offline:';
/** 2: the billing block of A-06-13 (`billing`, `invoices`). */
const VERSION = 2;

export interface StoreKey {
  tenantId: string;
  branchId: string;
  userId: string;
}

export const storeName = (key: StoreKey) =>
  `${STORE_PREFIX}${key.tenantId}:${key.branchId}:${key.userId}`;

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
  /** The earliest automatic no-show of a shift after the snapshot: a fresh one is due then. */
  nextSnapshotAt: string | null;
  /** The server's `now` of the last answered pull and when it came (ms): the offline clock. */
  pulledNow: string;
  pulledAt: number;
  /** The reception window's voice as the last snapshot had it (A-10-03); absent in an older store. */
  voice?: OfflineSnapshot['voice'];
}

/** What the outbox shows of a command besides the command (its number as printed). */
export interface CommandView {
  /** «م17», «14», or null when the command has no number. */
  number: string | null;
  /** A billing command: the invoices and receipt as the device worked them out (A-06-13). */
  billing?: BillingView;
  /** Instead of `billing` on refused money kept past its day or its session (`cutMoney`). */
  brief?: InvoiceBrief;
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
  /** The rows of «بعد المزامنة» marked «تمّت المراجعة» (A-05-16): kept until the next day. */
  reviewed?: string[];
  /** Its command saw a rate the pull after the sync no longer held (`judgeRates`). */
  newerRate?: boolean;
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
  /**
   * `ticket:<queueId>` → the last number minted; `file` → the last file number; `invoice` and
   * `receipt` → the last provisional invoice and receipt numbers (A-06-13).
   */
  provisional: { key: string; value: number };
  /** The snapshot's billing block but its invoices (A-06-13); `billing` → the block. */
  billing: { key: string; value: StoredBillingBlock };
  /** Today's patients' open invoices as the last pull left them (A-06-13). */
  invoices: { key: string; value: StoredInvoice };
}

export type OfflineDb = IDBPDatabase<Schema>;
export type OfflineSchema = Schema;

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
  'billing',
  'invoices',
] as const;

export async function openStore(key: StoreKey): Promise<OfflineDb> {
  const db: OfflineDb = await openDB<Schema>(storeName(key), VERSION, {
    upgrade(store, oldVersion) {
      if (oldVersion < 2) createBillingStores(store);
      if (oldVersion >= 1) return;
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

/**
 * The first automatic no-show of a shift still ahead at the snapshot: the server closes the
 * shift's absences and turns the doctor's card to the next one then (its end + 1 h).
 */
function nextEnd(snapshot: OfflineSnapshot): string | null {
  const now = Date.parse(snapshot.now);
  const ends = snapshot.cards
    .map((c) => c.autoNoShowAt)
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

/**
 * What outlives its day or its member's session of a result: refused money nobody has reviewed, cut
 * to what names it (`cutMoney`), as long as the server keeps its own copy (`keepDays`); of any
 * other, nothing (null).
 */
const leftOf = (row: StoredResult, at: number): StoredResult | null =>
  unsettledMoney(row) && at - row.at <= OFFLINE_COMMAND_RULES.keepDays * 86_400_000
    ? cutMoney(row)
    : null;

/** Whether the answer landed on the snapshot's day, by the server's clock (the device's may lie). */
function landedOn(row: StoredResult, snapshot: OfflineSnapshot, at: number): boolean {
  const landed = row.at + (Date.parse(snapshot.now) - at);
  return todayIn(snapshot.timeZone, landed) >= snapshot.date;
}

/** Whether the branch's day an answer landed on is not over at `at`, by the last pull's clock. */
function landedToday(row: StoredResult, meta: StoreMeta, at: number): boolean {
  const ahead = Date.parse(meta.pulledNow) - meta.pulledAt;
  return todayIn(meta.timeZone, row.at + ahead) >= todayIn(meta.timeZone, at + ahead);
}

/** Replaces the server's rows with a snapshot (the outbox, results and minted numbers stay). */
export async function putSnapshot(
  db: OfflineDb,
  snapshot: OfflineSnapshot,
  at = Date.now(),
): Promise<void> {
  const tx = db.transaction([...SERVER_ROWS, 'meta', 'results', 'provisional'], 'readwrite');
  await Promise.all(SERVER_ROWS.map((name) => tx.objectStore(name).clear()));
  // Another day: nothing of the day before stays but the answers that landed today (an outbox of
  // yesterday sent this morning) and, cut, refused money nobody has reviewed yet (audit SCH-01).
  const held = await tx.objectStore('meta').get('meta');
  if (held && held.date !== snapshot.date) {
    const results = tx.objectStore('results');
    for (const row of await results.getAll()) {
      if (landedOn(row, snapshot, at)) continue;
      const left = leftOf(row, at);
      if (left === null) await results.delete(row.commandId);
      else await results.put(left);
    }
    await tx.objectStore('provisional').clear();
  }
  for (const card of snapshot.cards) await tx.objectStore('cards').put(card);
  for (const row of snapshot.appointments) await tx.objectStore('appointments').put(row);
  for (const row of snapshot.patients) await tx.objectStore('patients').put(phoneTail(row));
  for (const row of snapshot.doctors) await tx.objectStore('doctors').put(row);
  for (const row of snapshot.rooms) await tx.objectStore('rooms').put(row);
  for (const row of snapshot.types) await tx.objectStore('types').put(row);
  for (const row of snapshot.counters) await tx.objectStore('counters').put(row);
  const billing = { billing: tx.objectStore('billing'), invoices: tx.objectStore('invoices') };
  if (snapshot.billing !== null) await putBilling(billing, snapshot.billing);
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
      voice: snapshot.voice,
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
  const tx = db.transaction(
    ['cards', 'appointments', 'patients', 'counters', 'meta', 'billing', 'invoices'],
    'readwrite',
  );
  for (const change of answer.changes) {
    if (BILLING_ENTITIES.has(change.entity)) {
      const rows = { billing: tx.objectStore('billing'), invoices: tx.objectStore('invoices') };
      await applyBillingChange(rows, change);
    } else if (change.entity === 'appointment') {
      const rows = tx.objectStore('appointments');
      if (change.op === 'delete' || change.data === null) await rows.delete(change.id);
      else await rows.put(change.data as StoredAppointment);
    } else if (change.entity === 'patient') {
      const rows = tx.objectStore('patients');
      if (change.op === 'delete' || change.data === null) await rows.delete(change.id);
      else await rows.put(phoneTail(change.data as StoredPatient));
    } else {
      // A doctor's cards (one a shift) and counters replace the doctor's (the member's id).
      const cards = tx.objectStore('cards');
      for (const card of await cards.getAll()) {
        if (card.doctor.memberId === change.id) await cards.delete(card.queueId);
      }
      const counters = tx.objectStore('counters');
      for (const counter of await counters.getAll()) {
        if (counter.memberId === change.id) await counters.delete(counter.queueId);
      }
      const day = change.op === 'delete' ? null : (change.data as Schemas['OfflineDoctorDay']);
      for (const card of day?.cards ?? []) await cards.put(card);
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

/**
 * Puts a command at the end of the outbox; its sequence. A clock that fell back since the last
 * pull (a machine restarted with a dead battery) would date it before the day it was made on: it
 * takes the pull's time, the latest the device knows (audit SCH-02).
 */
export async function enqueue(
  db: OfflineDb,
  command: OfflineCommand,
  view: CommandView,
  at = Date.now(),
): Promise<number> {
  const pulledAt = (await readMeta(db))?.pulledAt;
  const dated =
    pulledAt !== undefined && Date.parse(command.deviceTime) < pulledAt && at < pulledAt
      ? { ...command, deviceTime: new Date(pulledAt).toISOString() }
      : command;
  return db.add('outbox', { command: dated, view, queuedAt: at });
}

export async function pendingCommands(db: OfflineDb, limit?: number): Promise<OutboxEntry[]> {
  const rows = await db.getAll('outbox', undefined, limit);
  return rows.flatMap((row) => (row.seq === undefined ? [] : [{ ...row, seq: row.seq }]));
}

export const outboxCount = (db: OfflineDb) => db.count('outbox');

/**
 * A sent command as kept with its result: a chart's names and id only («بعد المزامنة» names it),
 * never its phones, birth date, mother's name or old file number (security review L3, A-05-16).
 */
function kept(command: OfflineCommand): OfflineCommand {
  const p = command.payload.patient;
  if (!p) return command;
  const { id, givenName, fatherName, familyName } = p;
  const patient = { id, givenName, fatherName, familyName } as typeof p;
  return { ...command, payload: { ...command.payload, patient } };
}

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
      command: kept(entry.command),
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

/** Marks rows of «بعد المزامنة» reviewed: `commandId` → the row kinds (A-05-16). */
export async function markReviewed(
  db: OfflineDb,
  rows: readonly { commandId: string; kind: string }[],
): Promise<void> {
  const tx = db.transaction('results', 'readwrite');
  for (const { commandId, kind } of rows) {
    const held = await tx.store.get(commandId);
    if (!held) continue;
    const reviewed = new Set(held.reviewed ?? []);
    reviewed.add(kind);
    await tx.store.put({ ...held, reviewed: [...reviewed] });
  }
  await tx.done;
}

/**
 * Deletes the changes the server refused to take (A-05-16, OD-183: the person confirmed «حذفها من
 * الجهاز»); the numbers minted for them stay used.
 */
export async function clearOutbox(db: OfflineDb): Promise<void> {
  await db.clear('outbox');
}

// ---------------------------------------------------------------------------------------------
// Lifetime

/**
 * Keeps only what must wait for the store's own member to sign in again: the outbox (with the
 * numbers minted and the meta) and, cut, refused money not yet reviewed. Today's rows and the other
 * results go (security review M2), but those that `unseen` names stay until the day they landed on
 * ends; the next sign-in pulls the day again. Whether anything waits.
 */
export async function trimToOutbox(
  db: OfflineDb,
  at = Date.now(),
  unseen: (row: StoredResult) => boolean = () => false,
): Promise<boolean> {
  // A store from before an upgrade lacks the newer rows (review S1): clear what it has.
  const has = (name: (typeof SERVER_ROWS)[number] | 'results' | 'outbox') =>
    db.objectStoreNames.contains(name);
  const names = SERVER_ROWS.filter(has);
  const waits = (['results', 'outbox'] as const).filter(has);
  if (waits.length === 0) return false;
  const meta = await readMeta(db);
  const stays = (row: StoredResult): StoredResult | null => {
    const left = leftOf(row, at);
    if (left !== null || meta === undefined || !unseen(row)) return left;
    if (!landedToday(row, meta, at)) return null;
    return BILLING_COMMANDS.has(row.command.type) ? cutMoney(row) : row;
  };
  const tx = db.transaction([...names, ...waits], 'readwrite');
  await Promise.all(names.map((name) => tx.objectStore(name).clear()));
  let left = 0;
  for (const row of has('results') ? await tx.objectStore('results').getAll() : []) {
    const cut = stays(row);
    if (cut === null) await tx.objectStore('results').delete(row.commandId);
    else {
      await tx.objectStore('results').put(cut);
      left += 1;
    }
  }
  if (has('outbox')) left += await tx.objectStore('outbox').count();
  await tx.done;
  return left > 0;
}

// `closeForSignOut`, `closeStoresOf`, `pendingOf` and `dropOtherStores`: `lifetime.ts`.
