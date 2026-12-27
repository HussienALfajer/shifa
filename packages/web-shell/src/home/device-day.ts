// The day as reception's device keeps it (slice A-13-03; spec A-13 criterion 23; screen contract row
// "Offline, reception's device"): the board's own offline day, counted. Only read, never opened anew,
// and only what a person of that desk already has on this device.

import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { useEffect, useState } from 'react';
import { keptDevice } from '../offline/device.ts';
import { storesOf } from '../offline/lifetime.ts';
import { localDay } from '../offline/local-day.ts';
import { openStore, pendingCommands, readStored } from '../offline/store.ts';
import { isReceptionDesk } from '../queue/desk.tsx';
import { todayIn } from '../scheduling/format.ts';
import type { SessionView } from '../session.ts';
import type { HomeQueue } from './data.ts';

export interface DeviceDay {
  queue: HomeQueue;
  /** The last thing it knows of: the server's last answer, or a change made here since (ms). */
  until: number;
  day: string;
  timeZone: string;
}

/** A change made at the board of another tab is seen this soon. */
const AGAIN_MS = 30_000;

/** Null without a store of today in this branch. */
export async function readDeviceDay(
  place: { tenantId: string; branchId: string; userId: string },
  now: number = Date.now(),
): Promise<DeviceDay | null> {
  const [key] = await storesOf(place.userId, place.tenantId, place.branchId);
  if (key === undefined) return null;
  const db = await openStore(key);
  try {
    const stored = await readStored(db);
    if (stored === null) return null;
    const { timeZone, date } = stored.meta;
    if (date !== todayIn(timeZone, now)) return null;
    const outbox = await pendingCommands(db);
    const local = localDay(stored, outbox, now);
    const coming = [...local.entries.values()].flatMap(({ entry }) =>
      entry.status === 'booked' || entry.status === 'confirmed'
        ? [entry.slotStart === null ? null : Date.parse(entry.slotStart)]
        : [],
    );
    const next = coming.flatMap((at) => (at !== null && at > now ? [at] : []));
    const { waiting, inRoom, done, noShow } = local.day.summary;
    return {
      queue: {
        waiting,
        inRoom,
        toCome: coming.length,
        done,
        noShow,
        avgWaitMinutes: null,
        nextAt: next.length === 0 ? null : new Date(Math.min(...next)).toISOString(),
        working: local.day.hasShiftsToday || waiting + inRoom + done > 0,
      },
      // By the server's clock at the last pull: it is compared with the server's own answer.
      until:
        Math.max(stored.meta.pulledAt, ...outbox.map((row) => row.queuedAt)) +
        (Date.parse(stored.meta.pulledNow) - stored.meta.pulledAt),
      day: date,
      timeZone,
    };
  } finally {
    db.close();
  }
}

/** The device's day while `on`; undefined until it was looked for. */
export function useDeviceDay(session: SessionView, on: boolean): DeviceDay | null | undefined {
  const { userId, permissions } = session;
  const tenantId = session.tenantId ?? '';
  const branchId = session.branchId ?? null;
  const desk =
    isReceptionDesk(session) &&
    permissions.includes('queue.offline') &&
    keptDevice({ tenantId, userId }) !== null;
  const [day, setDay] = useState<DeviceDay | null | undefined>(undefined);
  useEffect(() => {
    if (!on) {
      setDay(undefined);
      return undefined;
    }
    if (!desk || branchId === null) {
      setDay(null);
      return undefined;
    }
    let left = false;
    const read = () => {
      void readDeviceDay({ tenantId, branchId, userId })
        // The browser refuses its storage: as a device that keeps nothing.
        .catch(() => null)
        .then((found) => {
          if (!left) setDay(found);
        });
    };
    read();
    const timer = setInterval(read, AGAIN_MS);
    return () => {
      left = true;
      clearInterval(timer);
    };
  }, [on, desk, tenantId, branchId, userId]);
  return day;
}

export const zoneOf = (day: { timeZone: string } | null | undefined): string =>
  day?.timeZone ?? DEFAULT_TIME_ZONE;
