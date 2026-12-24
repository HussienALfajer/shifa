// «الإشعارات» (spec A-09 criteria 23, 43, 56; slice A-09-04): the member's own list, decided when it
// is read: replies and tasks near their time for whoever sends messages in that branch and may see
// the chart, the clinic's WhatsApp for its owners. Those of one kind, day and branch are one row; a
// row read is read with all behind it. Nothing here names a patient but the subject of one reply.
import { Inject, Injectable } from '@nestjs/common';
import type { Notice, NoticeCount, NoticeList, ReadNotices } from '@shifa/contracts';
import { appointment, messageReply, notice, noticeRead, type Tx } from '@shifa/db';
import { and, desc, eq, gt } from 'drizzle-orm';
import { TenantDb } from '../../../access/index.ts';
import { CLOCK, type Clock } from '../../../platform/clock.ts';
import { bookedCharts } from '../../patients/index.ts';
import { memberSignal } from '../../realtime/index.ts';
import { DEFAULT_TIME_ZONE, memberOfUser, wallClockOf } from '../../scheduling/index.ts';
import { isSupport, type MessagingWho, visibleTo } from '../access.ts';
import { expectedAt } from '../engine/appointments.ts';
import { compare, pageOf, type Place, placeAt } from '../pages.ts';
import { memberNames } from '../replies/reply-store.ts';
import { keptSince } from './notice-store.ts';

const PAGE = 30;
/** Of a clinic's 30 days; far above what any has. */
const MOST = 5000;

interface Seen {
  row: typeof notice.$inferSelect;
  readAt: Date | null;
  reply: typeof messageReply.$inferSelect | null;
  booking: typeof appointment.$inferSelect | null;
}

const placeOf = ({ row }: Seen): Place => ({ at: row.at, id: row.id });

@Injectable()
export class NoticesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  count(who: MessagingWho): Promise<NoticeCount> {
    return this.tenants.run(who.scope, (tx) => this.#unread(tx, who));
  }

  list(who: MessagingWho, cursor: string | undefined): Promise<NoticeList> {
    const after = placeAt(cursor);
    return this.tenants.run(who.scope, async (tx) => {
      const { rows } = await this.#own(tx, who);
      const place = (group: Seen[]) => placeOf(newestOf(group));
      const page = pageOf(groupsOf(rows), { place, after, size: PAGE, desc: true });
      return { items: await viewsOf(tx, who, page.items), nextCursor: page.nextCursor };
    });
  }

  /** What `ids` stand for, or everything up to `upTo`; one that is not the member's is ignored. */
  read(who: MessagingWho, { ids, upTo }: ReadNotices): Promise<NoticeCount> {
    return this.tenants.run(who.scope, async (tx) => {
      const { rows, memberId } = await this.#own(tx, who);
      const unread = rows.filter((r) => r.readAt === null);
      const newest = rows.find((r) => r.row.id === upTo);
      const asked = new Set(ids);
      const named = unread.filter((r) => asked.has(r.row.id));
      const now = unread.filter(
        (r) =>
          (newest !== undefined && compare(placeOf(r), placeOf(newest)) <= 0) ||
          named.some((n) => keyOf(n) === keyOf(r) && compare(placeOf(r), placeOf(n)) <= 0),
      );
      if (memberId !== null && now.length > 0) {
        const { tenantId } = who.scope;
        const readAt = this.clock.now();
        await tx
          .insert(noticeRead)
          .values(now.map((r) => ({ tenantId, noticeId: r.row.id, memberId, readAt })))
          .onConflictDoNothing();
        await memberSignal(tx, tenantId, [memberId], { kind: 'notices' });
      }
      return this.#unread(tx, who);
    });
  }

  async #unread(tx: Tx, who: MessagingWho): Promise<NoticeCount> {
    // A support session is nobody's bell.
    if (isSupport(who)) return { unread: 0 };
    const { rows } = await this.#own(tx, who);
    return { unread: groupsOf(rows).filter((g) => newestOf(g).readAt === null).length };
  }

  /** The notices this member may act on, newest first. */
  async #own(tx: Tx, who: MessagingWho): Promise<{ rows: Seen[]; memberId: string | null }> {
    const { permissions, principal, scope } = who;
    const memberId = isSupport(who) ? null : await memberOfUser(tx, scope.userId);
    const branches = permissions.branchesHolding(principal, 'messages.send');
    const owner = permissions.holds(principal, 'clinic.settings.manage');
    const found = await tx
      .select({
        row: notice,
        readAt: noticeRead.readAt,
        reply: messageReply,
        booking: appointment,
      })
      .from(notice)
      .leftJoin(
        noticeRead,
        and(
          eq(noticeRead.noticeId, notice.id),
          // Nobody's id: a support session has read none.
          eq(noticeRead.memberId, memberId ?? '00000000-0000-0000-0000-000000000000'),
        ),
      )
      .leftJoin(messageReply, eq(messageReply.id, notice.replyId))
      .leftJoin(appointment, eq(appointment.id, messageReply.appointmentId))
      .where(gt(notice.at, keptSince(this.clock.now())))
      .orderBy(desc(notice.at), desc(notice.id))
      .limit(MOST);
    const mine = found.filter(({ row, reply }) => {
      if (row.branchId === null) return owner;
      if (branches !== null && !branches.has(row.branchId)) return false;
      // The patient's own next answer, or the visit itself, left nothing to act on.
      return reply === null || reply.outcome === null || reply.handledBy !== null;
    });
    const charts = new Set(
      (
        await visibleTo(
          tx,
          who,
          mine.flatMap((m) => (m.booking === null ? [] : [m.booking])),
        )
      ).map((b) => b.id),
    );
    return { rows: mine.filter((m) => m.booking === null || charts.has(m.booking.id)), memberId };
  }
}

/** One kind, one day, one branch, all read or none, and one who dealt with them. */
function keyOf({ row, readAt, reply }: Seen): string {
  const day = wallClockOf(row.at, DEFAULT_TIME_ZONE).date;
  const read = readAt === null ? 'new' : 'read';
  return [row.kind, day, row.branchId ?? '', read, reply?.handledBy ?? ''].join('|');
}

/** `rows` are newest first, and so are the groups and what is in each. */
function groupsOf(rows: readonly Seen[]): Seen[][] {
  const groups = new Map<string, Seen[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()];
}

function newestOf(group: readonly Seen[]): Seen {
  const [first] = group;
  if (!first) throw new Error('empty notice group');
  return first;
}

async function viewsOf(tx: Tx, who: MessagingWho, groups: readonly Seen[][]): Promise<Notice[]> {
  const support = isSupport(who);
  const single = groups.flatMap((g) => (g.length === 1 ? [newestOf(g).booking] : []));
  const bookings = support ? [] : single.filter((b) => b !== null);
  const charts = await bookedCharts(
    tx,
    bookings.map((b) => b.patientId),
  );
  const handlers = support ? [] : groups.map((g) => newestOf(g).reply?.handledBy ?? null);
  const names = await memberNames(tx, [...bookings.map((b) => b.memberId), ...handlers]);
  return groups.map((group): Notice => {
    const newest = newestOf(group);
    const { row, readAt, reply, booking } = newest;
    return {
      id: row.id,
      kind: row.kind,
      at: row.at.toISOString(),
      count: group.reduce((sum, g) => sum + g.row.count, 0),
      branchId: row.branchId,
      subject:
        row.kind === 'tasks_due'
          ? {
              appointmentId: null,
              patientName: null,
              doctorName: null,
              startsAt: row.soonestAt?.toISOString() ?? null,
            }
          : group.length > 1 || booking === null
            ? null
            : {
                appointmentId: booking.id,
                patientName: charts.get(booking.patientId)?.displayName ?? null,
                doctorName: names.get(booking.memberId) ?? null,
                startsAt: expectedAt(booking).toISOString(),
              },
      readAt: readAt?.toISOString() ?? null,
      handledBy: names.get(reply?.handledBy ?? '') ?? null,
    };
  });
}
