// «متابعات لم تُحجز» (spec A-09 criteria 9, 39; slice A-09-04): the follow-ups a doctor set and nobody
// booked, from 3 days before their date to 14 days after it on the branch's calendar, and their
// reminder, which leaves only when a member asks. The clinical module says which they are: a visit,
// a patient, a doctor and a day, never a word of the note.
import { Inject, Injectable } from '@nestjs/common';
import {
  FOLLOW_UP_RULES,
  type FollowUpList,
  type FollowUpListQuery,
  type FollowUpSkipReason,
  type FollowUpsReminded,
  type RemindFollowUps,
  type UnbookedFollowUp,
} from '@shifa/contracts';
import { message, messageTask, type TaskReason, type Tx } from '@shifa/db';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { TenantDb } from '../../../access/index.ts';
import { CLOCK, type Clock } from '../../../platform/clock.ts';
import { bookedCharts, inactiveCharts } from '../../patients/index.ts';
import { addDays, instantOf, todayIn } from '../../scheduling/index.ts';
import { assertSends, auditAsked, isSupport, type MessagingWho, visibleTo } from '../access.ts';
import { freeKey, zonesOf } from '../engine/appointments.ts';
import { carrierOf, refusalOf } from '../engine/carrier.ts';
import { chartFacts, chartPhones } from '../engine/content.ts';
import { eventsOn, type MessageRow, plan, toTasks } from '../engine/ledger.ts';
import {
  heardBy,
  PATIENT_APP_PORT,
  type PatientAppPort,
  type UnbookedFollowUpRow,
} from '../engine/ports.ts';
import { outOfQuiet } from '../engine/timing.ts';
import { Truth } from '../engine/truth-ports.ts';
import { stateOf } from '../history/heads.ts';
import { optInsOf } from '../opt-in-state.ts';
import { pageOf, placeAt } from '../pages.ts';
import { memberNames } from '../replies/reply-store.ts';

const PAGE = 50;
const DAY = 86_400_000;

const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

interface Reminder {
  row: MessageRow;
  /** Still counts: it waits, or it went a few days ago. */
  stands: boolean;
}

@Injectable()
export class FollowUpRemindersService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(Truth) private readonly ports: Truth,
    @Inject(PATIENT_APP_PORT) private readonly app: PatientAppPort,
  ) {}

  list(who: MessagingWho, { branchId, cursor }: FollowUpListQuery): Promise<FollowUpList> {
    const after = placeAt(cursor);
    return this.tenants.run(who.scope, async (tx) => {
      const { rows, today, now } = await this.unbookedIn(tx, who, branchId);
      const page = pageOf(rows, {
        place: (r) => ({ at: new Date(`${r.dueOn}T00:00:00Z`), id: r.visitId }),
        after,
        size: PAGE,
      });
      return {
        items: await this.#views(tx, who, page.items, { today, now }),
        total: rows.length,
        eventOn: (await eventsOn(tx)).has('follow_up'),
        nextCursor: page.nextCursor,
      };
    });
  }

  /** The branch's whole list, before it is cut into pages (A-13-02: the home page counts it). */
  async unbookedIn(
    tx: Tx,
    who: MessagingWho,
    branchId: string,
  ): Promise<{ rows: UnbookedFollowUpRow[]; today: string; now: Date }> {
    assertSends(who, branchId);
    const now = this.clock.now();
    const zone = (await zonesOf(tx, [branchId])).get(branchId) ?? 'UTC';
    const today = todayIn(zone, { now: () => now });
    const all = await this.ports.followUps.unbooked(tx, { branchId, ...windowOf(today) });
    return { rows: await ofActiveCharts(tx, await visibleTo(tx, who, all)), today, now };
  }

  async #views(
    tx: Tx,
    who: MessagingWho,
    rows: readonly UnbookedFollowUpRow[],
    { today, now }: { today: string; now: Date },
  ): Promise<UnbookedFollowUp[]> {
    const patientIds = rows.map((r) => r.patientId);
    const charts = await bookedCharts(tx, patientIds);
    const phones = await chartFacts(tx, patientIds);
    const optIns = await optInsOf(
      tx,
      [...phones.values()].map((p) => p.phone),
    );
    const doctors = await memberNames(
      tx,
      rows.map((r) => r.memberId),
    );
    const last = await lastReminders(
      tx,
      rows.map((r) => r.visitId),
      now,
    );
    const support = isSupport(who);
    return rows.map((r): UnbookedFollowUp => {
      const reminder = last.get(r.visitId);
      return {
        visitId: r.visitId,
        patient: {
          id: r.patientId,
          name: support ? null : (charts.get(r.patientId)?.displayName ?? null),
        },
        fileNumber: support ? null : (charts.get(r.patientId)?.fileNumber ?? null),
        phone: support ? null : (phones.get(r.patientId)?.phone ?? null),
        doctorId: r.memberId,
        doctorName: support ? null : (doctors.get(r.memberId) ?? null),
        date: r.dueOn,
        overdueDays: daysBetween(r.dueOn, today),
        optIn: optIns(phones.get(r.patientId)?.phone).state,
        lastReminder: reminder
          ? {
              at: (reminder.row.sentAt ?? reminder.row.updatedAt).toISOString(),
              state: stateOf(reminder.row),
            }
          : null,
        remindable: reminder?.stands !== true,
      };
    });
  }

  /** Each visit once per command: repeated, what it already wrote is only counted again. */
  remind(
    who: MessagingWho,
    { commandId, visitIds }: RemindFollowUps,
    requestId: string,
  ): Promise<FollowUpsReminded> {
    return this.tenants.run(who.scope, async (tx) => {
      const now = this.clock.now();
      const asked = [...new Set(visitIds)];
      const before = await tx
        .select({ visitId: message.visitId, taskId: messageTask.id })
        .from(message)
        .leftJoin(messageTask, eq(messageTask.messageId, message.id))
        .where(and(eq(message.commandId, commandId), eq(message.event, 'follow_up')));
      const written = new Set(before.map((b) => b.visitId));
      const answer: FollowUpsReminded = {
        queued: before.filter((b) => b.taskId === null).length,
        manual: before.filter((b) => b.taskId !== null).length,
        skipped: [],
      };
      const rest = asked.filter((id) => !written.has(id));
      if (rest.length === 0) return answer;
      const rows = await this.#remindable(tx, who, rest, now);
      const skip = (visitId: string, reason: FollowUpSkipReason) =>
        answer.skipped.push({ visitId, reason });
      const on = (await eventsOn(tx)).has('follow_up');
      const last = await lastReminders(tx, rest, now);
      const { tenantId } = who.scope;
      const { session, state } = await carrierOf(tx, tenantId, now);
      const charts = await chartFacts(
        tx,
        [...rows.values()].map((r) => r.patientId),
      );
      const phones = [...charts.values()].map((c) => c.phone);
      const optIns = await optInsOf(tx, phones);
      const accounts = await this.app.devices(tx, chartPhones(charts), now);
      const zones = await zonesOf(
        tx,
        [...rows.values()].map((r) => r.branchId),
      );
      const byHand: { row: MessageRow; reason: TaskReason }[] = [];
      for (const visitId of rest) {
        const row = rows.get(visitId);
        const phone = charts.get(row?.patientId ?? '')?.phone;
        if (row === undefined || phone === undefined) {
          skip(visitId, 'booked');
          continue;
        }
        const word = optIns(phone).state;
        if (!on) skip(visitId, 'event_off');
        else if (word === 'stopped') skip(visitId, 'opted_out');
        else if (last.get(visitId)?.stands === true) skip(visitId, 'reminded_recently');
        else {
          const zone = zones.get(row.branchId) ?? 'UTC';
          const sent = await writeReminder(tx, row, { tenantId, zone, commandId, now });
          // Another member's reminder was written at this very moment.
          if (sent === null) skip(visitId, 'reminded_recently');
          else {
            const event = 'messaging.follow_up_reminded';
            await auditAsked(tx, who, event, { targetId: visitId, requestId, message: sent });
            const said = session !== null && word === 'on' ? 'on' : undefined;
            const refusal = refusalOf(said, state);
            // The patient's app is tried by the worker, before any member.
            const inApp = heardBy(accounts, sent).length > 0;
            if (refusal === null || inApp) answer.queued += 1;
            else byHand.push({ row: sent, reason: refusal });
          }
        }
      }
      answer.manual += await toTasks(tx, byHand, now);
      return answer;
    });
  }

  /** Those among `visitIds` still on the list, by visit; 403 for a branch the member lacks. */
  async #remindable(
    tx: Tx,
    who: MessagingWho,
    visitIds: readonly string[],
    now: Date,
  ): Promise<ReadonlyMap<string, UnbookedFollowUpRow>> {
    const rows = await this.ports.followUps.unbooked(tx, { visitIds });
    for (const branchId of new Set(rows.map((r) => r.branchId))) assertSends(who, branchId);
    const zones = await zonesOf(
      tx,
      rows.map((r) => r.branchId),
    );
    const listed = rows.filter((r) => {
      const { from, to } = windowOf(todayIn(zones.get(r.branchId) ?? 'UTC', { now: () => now }));
      return r.dueOn >= from && r.dueOn <= to;
    });
    const seen = await ofActiveCharts(tx, await visibleTo(tx, who, listed));
    return new Map(seen.map((r) => [r.visitId, r]));
  }
}

/** The reminder that waits for its turn; null when another member's took the key first. */
async function writeReminder(
  tx: Tx,
  row: UnbookedFollowUpRow,
  of: { tenantId: string; zone: string; commandId: string; now: Date },
): Promise<MessageRow | null> {
  const { tenantId, zone, commandId, now } = of;
  const key = await freeKey(tx, `follow_up:${row.visitId}`);
  const endsAt = instantOf(addDays(row.dueOn, FOLLOW_UP_RULES.daysAfter + 1), '00:00', zone);
  const [written] = await plan(
    tx,
    [
      {
        tenantId,
        event: 'follow_up',
        key,
        patientId: row.patientId,
        branchId: row.branchId,
        doctorMemberId: row.memberId,
        visitId: row.visitId,
        dueDay: row.dueOn,
        dueAt: outOfQuiet(now, zone, key),
        latestAt: endsAt,
        endsAt,
        commandId,
      },
    ],
    now,
  );
  return written ?? null;
}

/** From 14 days before today to 3 days after it. */
const windowOf = (today: string) => ({
  from: addDays(today, -FOLLOW_UP_RULES.daysAfter),
  to: addDays(today, FOLLOW_UP_RULES.daysBefore),
});

async function ofActiveCharts(
  tx: Tx,
  rows: readonly UnbookedFollowUpRow[],
): Promise<UnbookedFollowUpRow[]> {
  const gone = await inactiveCharts(
    tx,
    rows.map((r) => r.patientId),
  );
  return rows.filter((r) => !gone.has(r.patientId));
}

/** The newest reminder of each visit, and whether it still counts. */
async function lastReminders(
  tx: Tx,
  visitIds: readonly string[],
  now: Date,
): Promise<ReadonlyMap<string, Reminder>> {
  if (visitIds.length === 0) return new Map();
  const rows = await tx
    .select({ row: message, task: messageTask.state })
    .from(message)
    .leftJoin(messageTask, eq(messageTask.messageId, message.id))
    .where(and(eq(message.event, 'follow_up'), inArray(message.visitId, [...visitIds])))
    .orderBy(asc(message.createdAt), asc(message.id));
  const since = now.getTime() - FOLLOW_UP_RULES.againAfterDays * DAY;
  const last = new Map<string, Reminder>();
  for (const { row, task } of rows) {
    const waits = row.state === 'waiting' || row.state === 'sending' || task === 'open';
    const recent = Math.max(row.createdAt.getTime(), row.sentAt?.getTime() ?? 0) > since;
    const stands = row.state !== 'dropped' && (waits || recent);
    last.set(row.visitId ?? '', { row, stands });
  }
  return last;
}
