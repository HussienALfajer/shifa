// The figures of a branch's day as the home page shows them (spec A-13 criteria 1, 2, 25, 32; slice
// A-13-02): over the board's own day and reach, without its cards. The board counts the same rows.
import { Inject, Injectable } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { viewReach, type Who } from './access.ts';
import { avgWaitMinutes } from './call-facts.ts';
import { loadDay } from './day.ts';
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
    const day = await loadDay(tx, who.scope.tenantId, branchId, reach, now);
    const of = (status: string) => day.rows.filter((r) => r.status === status).length;
    const coming = day.rows.filter((r) => r.status === 'booked' || r.status === 'confirmed');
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
      avgWaitMinutes: avgWaitMinutes(day),
      nextAt: next.length === 0 ? null : new Date(Math.min(...next)),
      working: day.hasShifts || waiting + inRoom + done > 0,
    };
  }
}
