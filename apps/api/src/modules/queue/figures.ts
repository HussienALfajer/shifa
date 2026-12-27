// The figures of a branch's day as the home page shows them (spec A-13 criteria 1, 2, 25, 32; slice
// A-13-02): over the board's own rows and reach (`dayRows`), without placing them in
// queues, which asks for the shifts of every doctor: this is read each minute for each branch.
import { Inject, Injectable } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { entriesByAppointment } from '../appointments/index.ts';
import {
  branchDoctors,
  dayBounds,
  doctorsWithHours,
  shiftsOf,
  todayIn,
} from '../scheduling/index.ts';
import { viewReach, type Who } from './access.ts';
import { avgWaitMinutes } from './call-facts.ts';
import { branchZone, dayRows } from './day.ts';
import { QueueMovesService } from './moves.service.ts';

export interface DayFigures {
  /** Of the reader's own patients: asked for, or all they may see there. */
  own: boolean;
  waiting: number;
  inRoom: number;
  /** Booked for today, and neither here, absent nor cancelled. */
  toCome: number;
  done: number;
  noShow: number;
  avgWaitMinutes: number | null;
  /** When the next of `toCome` is expected, after now. */
  nextAt: Date | null;
  /** Some doctor has a shift today, or somebody came. */
  working: boolean;
}

@Injectable()
export class QueueFigures {
  constructor(@Inject(QueueMovesService) private readonly moves: QueueMovesService) {}

  /** The no-shows that are due, as before every read of the board. */
  sweep(who: Who, branchId: string, requestId: string): Promise<void> {
    return this.moves.sweep(who, branchId, requestId);
  }

  /** Today in the branch (404 without `queue.view` there); `own`: the reader's own patients. */
  async read(
    tx: Tx,
    who: Who,
    { branchId, now, own = false }: { branchId: string; now: Date; own?: boolean },
  ): Promise<DayFigures> {
    const seen = await viewReach(tx, who, branchId);
    const reach = own ? { ...seen, reach: 'own' as const } : seen;
    const zone = await branchZone(tx, branchId);
    const today = todayIn(zone, { now: () => now });
    const doctors = (await branchDoctors(tx, branchId))
      .map((d) => d.memberId)
      .filter((id) => reach.reach === 'all' || id === reach.me);
    const rows = await dayRows(tx, branchId, doctors, reach, dayBounds(today, zone));
    const entries = await entriesByAppointment(
      tx,
      rows.map((r) => r.id),
    );
    const someShift = async () => {
      const planned = await doctorsWithHours(tx, branchId, today);
      for (const id of doctors.filter((d) => planned.has(d))) {
        if ((await shiftsOf(tx, id, branchId, zone, [today])).length > 0) return true;
      }
      return false;
    };
    const of = (status: string) => rows.filter((r) => r.status === status).length;
    const coming = rows.filter((r) => r.status === 'booked' || r.status === 'confirmed');
    const next = coming
      .map((r) => (r.queueExpectedAt ?? r.startsAt).getTime())
      .filter((at) => at > now.getTime());
    const [waiting, inRoom, done] = [of('waiting'), of('in_room'), of('done')];
    return {
      own: reach.reach === 'own',
      waiting,
      inRoom,
      toCome: coming.length,
      done,
      noShow: of('no_show'),
      avgWaitMinutes: avgWaitMinutes({ rows, entries }),
      nextAt: next.length === 0 ? null : new Date(Math.min(...next)),
      working: waiting + inRoom + done > 0 || (await someShift()),
    };
  }
}
