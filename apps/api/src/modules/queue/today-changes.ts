// The queue's side of A-04's writes (slice A-05-05; the appointments module's TODAY_CHANGES_PORT):
// a booking, confirmation, cancellation or reschedule of an appointment of today moves its
// occurrence's version once (the before and after states of a reschedule within one occurrence
// count once), so the board's version moves and a realtime signal follows. An appointment of
// another day changes nothing. Runs in the A-04 write's transaction, after its row lock (a deadlock
// with a queue write on the same appointment is retried by A-04's withDeadlockRetry).
import { Inject, Injectable } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import type { AppointmentRow, TodayChangesPort } from '../appointments/index.ts';
import { todayIn, wallClockOf } from '../scheduling/index.ts';
import { branchZone, occurrenceOfRow } from './day.ts';
import { bumpOccurrence } from './queue-store.ts';

@Injectable()
export class TodayChanges implements TodayChangesPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async changed(tx: Tx, tenantId: string, rows: readonly AppointmentRow[]): Promise<void> {
    const bumped = new Set<string>();
    const zones = new Map<string, string>();
    for (const row of rows) {
      const zone = zones.get(row.branchId) ?? (await branchZone(tx, row.branchId));
      zones.set(row.branchId, zone);
      if (wallClockOf(row.startsAt, zone).date !== todayIn(zone, this.clock)) continue;
      const o = await occurrenceOfRow(tx, tenantId, row, zone);
      if (bumped.has(o.queueId)) continue;
      bumped.add(o.queueId);
      await bumpOccurrence(tx, tenantId, o);
    }
  }
}
