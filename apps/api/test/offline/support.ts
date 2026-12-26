// Helpers for the A-05-08 offline pull tests: the two routes, a device's store built from a
// snapshot and its changes applied in order (as A-05-13's client will), and the parts a fresh
// snapshot must equal once the changes are applied (cards, counters, appointments, charts).
import {
  OfflineChanges,
  type OfflineChanges as OfflineChangesBody,
  OfflineSnapshot,
  type OfflineSnapshot as OfflineSnapshotBody,
} from '@shifa/contracts';
import type { LightMyRequestResponse } from 'fastify';
import { type DayWorld, get } from '../queue/support.ts';

export const snapshotOf = (w: DayWorld, cookie: string, branchId = w.clinic.branchId) =>
  get(w.world.app, `/offline/snapshot?branchId=${branchId}`, cookie);

export const changesOf = (
  w: DayWorld,
  cookie: string,
  since: string,
  branchId = w.clinic.branchId,
) =>
  get(
    w.world.app,
    `/offline/changes?branchId=${branchId}&since=${encodeURIComponent(since)}`,
    cookie,
  );

function ok(res: LightMyRequestResponse, what: string) {
  if (res.statusCode !== 200) throw new Error(`${what}: ${String(res.statusCode)} ${res.body}`);
  return res.json<unknown>();
}

/** `GET /offline/snapshot` (200 expected), checked against its contract. */
export async function snapshot(w: DayWorld, cookie = w.desk.cookie): Promise<OfflineSnapshotBody> {
  return OfflineSnapshot.parse(ok(await snapshotOf(w, cookie), 'snapshot'));
}

/** Every change after `since` (following `more`), and the last cursor. */
export async function changesSince(
  w: DayWorld,
  since: string,
  cookie = w.desk.cookie,
): Promise<OfflineChangesBody> {
  const all: OfflineChangesBody['changes'] = [];
  let cursor = since;
  for (let i = 0; i < 50; i += 1) {
    const page = OfflineChanges.parse(ok(await changesOf(w, cookie, cursor), 'changes'));
    all.push(...page.changes);
    cursor = page.cursor;
    if (!page.more) return { ...page, changes: all, cursor };
  }
  throw new Error('changes never ended');
}

/** What a device keeps, by id. */
export interface Store {
  cards: Map<string, unknown>;
  counters: Map<string, unknown>;
  appointments: Map<string, unknown>;
  patients: Map<string, unknown>;
}

export function storeOf(snap: OfflineSnapshotBody): Store {
  return {
    cards: new Map(snap.cards.map((c) => [c.queueId, c])),
    counters: new Map(snap.counters.map((c) => [c.queueId, c])),
    appointments: new Map(snap.appointments.map((a) => [a.id, a])),
    patients: new Map(snap.patients.map((p) => [p.id, p])),
  };
}

/** Applies changes in order, as the device does. */
export function apply(store: Store, changes: OfflineChangesBody['changes']): Store {
  for (const change of changes) {
    if (change.entity === 'doctor') {
      for (const [id, counter] of store.counters) {
        if ((counter as { memberId: string }).memberId === change.id) store.counters.delete(id);
      }
      for (const [id, card] of store.cards) {
        const { doctor } = card as { doctor: { memberId: string } };
        if (doctor.memberId === change.id) store.cards.delete(id);
      }
      if (change.op === 'upsert' && change.data) {
        for (const card of change.data.cards) store.cards.set(card.queueId, card);
        for (const c of change.data.counters) store.counters.set(c.queueId, c);
      }
    } else if (change.entity === 'appointment' || change.entity === 'patient') {
      // Billing entities (A-06-08) are another store; these tests compare the queue's.
      const map = change.entity === 'appointment' ? store.appointments : store.patients;
      if (change.op === 'delete') map.delete(change.id);
      else map.set(change.id, change.data);
    }
  }
  return store;
}

/** A store as sorted plain data, for comparison. */
export function plain(store: Store) {
  const sorted = (m: Map<string, unknown>) =>
    [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
  return {
    cards: sorted(store.cards),
    counters: sorted(store.counters),
    appointments: sorted(store.appointments),
    patients: sorted(store.patients),
  };
}

/** A cursor with one part replaced (date, branch or number). */
export function cursorWith(cursor: string, part: 0 | 1 | 2, value: string): string {
  const parts = cursor.split('.');
  parts[part] = value;
  return parts.join('.');
}
