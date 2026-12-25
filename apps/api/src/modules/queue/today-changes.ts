// The queue's side of A-04's writes (slice A-05-05; the appointments module's TODAY_CHANGES_PORT):
// a booking, confirmation, cancellation or reschedule of an appointment of today moves its
// occurrence's version once (the before and after states of a reschedule within one occurrence
// count once), so the board's version moves and a realtime signal follows. An appointment of
// another day changes nothing. Runs after the A-04 write committed, in its own transaction that
// locks only the occurrence (no lock-order cycle with queue writes, review B1); a failure is
// logged, never thrown: the write stands and the board catches up at the next signal or poll.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import type { AppointmentRow, TodayChangesPort } from '../appointments/index.ts';
import { todayIn, wallClockOf } from '../scheduling/index.ts';
import { branchZone, occurrenceOfRow } from './day.ts';
import { bumpOccurrence } from './queue-store.ts';

@Injectable()
export class TodayChanges implements TodayChangesPort {
  readonly #log = new Logger('TodayChanges');

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async changed(scope: RequestScope, rows: readonly AppointmentRow[]): Promise<void> {
    if (rows.length === 0) return;
    try {
      await this.tenants.run(scope, async (tx) => {
        const bumped = new Set<string>();
        const zones = new Map<string, string>();
        for (const row of rows) {
          const zone = zones.get(row.branchId) ?? (await branchZone(tx, row.branchId));
          zones.set(row.branchId, zone);
          if (wallClockOf(row.startsAt, zone).date !== todayIn(zone, this.clock)) continue;
          const o = await occurrenceOfRow(tx, scope.tenantId, row, zone);
          if (bumped.has(o.queueId)) continue;
          bumped.add(o.queueId);
          await bumpOccurrence(tx, { tenantId: scope.tenantId, at: this.clock.now() }, o);
        }
      });
    } catch (err) {
      this.#log.warn({ err: describeError(err) }, 'today’s occurrence not moved after a change');
    }
  }
}
