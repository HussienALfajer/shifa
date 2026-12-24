// «ردود تحتاجك» (spec A-09 criteria 17, 18, 40, 41; slice A-09-04): the open replies of a branch,
// soonest appointment first, and the two answers that change no appointment: keep it although the
// patient asked to cancel, and "seen" of an unclear or late one. Accepting and confirming are the
// appointments module's, with this reply's id.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Reply, ReplyList } from '@shifa/contracts';
import { appointment, messageReply, type Tx } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import { TenantDb } from '../../../access/index.ts';
import { CLOCK, type Clock } from '../../../platform/clock.ts';
import { bookedCharts } from '../../patients/index.ts';
import { assertSends, assertVisible, isSupport, type MessagingWho, visibleTo } from '../access.ts';
import { expectedAt } from '../engine/appointments.ts';
import { writerOf } from '../tasks/tasks.service.ts';
import { assertReplyOpen, memberNames, type ReplyRow, tellClosed } from './reply-store.ts';

/** A late word nobody looked at stops asking after this long. */
const LATE_KEPT_MS = 3 * 86_400_000;

type Booking = typeof appointment.$inferSelect;
interface Open {
  row: ReplyRow;
  booking: Booking;
}

@Injectable()
export class RepliesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(who: MessagingWho, branchId: string): Promise<ReplyList> {
    return this.tenants.run(who.scope, async (tx) => {
      assertSends(who, branchId);
      const now = this.clock.now();
      const rows = await tx
        .select({ row: messageReply, booking: appointment })
        .from(messageReply)
        .innerJoin(appointment, eq(appointment.id, messageReply.appointmentId))
        .where(and(eq(messageReply.branchId, branchId), isNull(messageReply.outcome)));
      const asking = rows.filter(({ row, booking }) =>
        row.kind === 'late'
          ? now.getTime() - row.at.getTime() < LATE_KEPT_MS
          : expectedAt(booking) > now,
      );
      const seen = new Set(
        (
          await visibleTo(
            tx,
            who,
            asking.map((a) => a.booking),
          )
        ).map((b) => b.id),
      );
      const open = asking
        .filter((a) => seen.has(a.booking.id))
        .sort(
          (a, b) =>
            expectedAt(a.booking).getTime() - expectedAt(b.booking).getTime() ||
            a.row.at.getTime() - b.row.at.getTime(),
        );
      return { items: await viewsOf(tx, who, open) };
    });
  }

  /** No message goes: the screen says to call (criterion 40). */
  keep(who: MessagingWho, id: string, commandId: string): Promise<Reply> {
    return this.#close(who, id, { commandId, outcome: 'kept' });
  }

  seen(who: MessagingWho, id: string, commandId: string): Promise<Reply> {
    return this.#close(who, id, { commandId, outcome: 'seen' });
  }

  #close(
    who: MessagingWho,
    id: string,
    { commandId, outcome }: { commandId: string; outcome: 'kept' | 'seen' },
  ): Promise<Reply> {
    return this.tenants.run(who.scope, async (tx) => {
      const [known] = await tx
        .select({ appointmentId: messageReply.appointmentId })
        .from(messageReply)
        .where(eq(messageReply.id, id));
      if (!known) throw new NotFoundException();
      // The appointment first, then its reply: the order of every writer.
      const [booking] = await tx
        .select()
        .from(appointment)
        .where(eq(appointment.id, known.appointmentId))
        .for('update');
      const [row] = await tx
        .select()
        .from(messageReply)
        .where(eq(messageReply.id, id))
        .for('update');
      if (!booking || !row) throw new NotFoundException();
      assertSends(who, row.branchId);
      await assertVisible(tx, who, booking);
      const handledBy = await writerOf(tx, who);
      let closed = row;
      if (row.commandId !== commandId) {
        // Only a request is kept, and only what asks for nothing is merely seen.
        if ((outcome === 'kept') !== (row.kind === 'cancel_request')) throw new NotFoundException();
        await assertReplyOpen(tx, row);
        const [saved] = await tx
          .update(messageReply)
          .set({ outcome, commandId, handledBy, handledAt: this.clock.now() })
          .where(eq(messageReply.id, id))
          .returning();
        if (!saved) throw new Error('reply not written');
        closed = saved;
        await tellClosed(tx, who.scope.tenantId, [closed]);
      }
      const [view] = await viewsOf(tx, who, [{ row: closed, booking }]);
      if (!view) throw new Error('reply not read');
      return view;
    });
  }
}

/** Names are null in a support session; what the patient wrote is kept nowhere. */
async function viewsOf(tx: Tx, who: MessagingWho, rows: readonly Open[]): Promise<Reply[]> {
  const support = isSupport(who);
  const charts = support
    ? new Map<string, { displayName: string }>()
    : await bookedCharts(
        tx,
        rows.map((r) => r.booking.patientId),
      );
  const names = support
    ? new Map<string, string>()
    : await memberNames(
        tx,
        rows.flatMap((r) => [r.booking.memberId, r.row.handledBy]),
      );
  return rows.map(({ row, booking }): Reply => {
    const { outcome, handledAt, handledBy } = row;
    return {
      id: row.id,
      kind: row.kind,
      appointment: {
        id: booking.id,
        startsAt: expectedAt(booking).toISOString(),
        doctorName: names.get(booking.memberId) ?? null,
        state: booking.status,
        updatedAt: booking.updatedAt.toISOString(),
      },
      patient: {
        id: booking.patientId,
        name: charts.get(booking.patientId)?.displayName ?? null,
      },
      at: row.at.toISOString(),
      handled:
        outcome === null || handledAt === null
          ? null
          : { outcome, byName: names.get(handledBy ?? '') ?? null, at: handledAt.toISOString() },
    };
  });
}
