// «إعدادات الدور» (spec A-05 criteria 5, 29, 44; slice A-05-03; contract rows Settings, Save a
// doctor's rule or room, Save the branch's ticket and label): `queue.setup.manage` in the branch
// (404 elsewhere; a support session reads). Each doctor of the branch with the walk-in rule in
// force now (every two by default), a rule waiting for the next occurrence (`pending`), the default
// room and the modes and weekdays of their shifts; the active rooms; the branch's ticket width and
// label (settings cascade at branch scope). A save names the `updatedAt` it was decided on (409
// `stale`); a branch's saves run one at a time (a transaction advisory lock). A rule saved while
// the doctor's shift is live applies from their next occurrence (G16); the room at once (G17).
// Audit `queue.settings_changed` with ids and keys only.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type QueueBranchSettings,
  type QueueBranchSettingsResult,
  type QueueDoctorSetting,
  type QueueDoctorSettingResult,
  type QueueSettings,
  type QueueTicketLabel,
  type QueueTicketWidth,
  SHIFT_MODES,
  type UpdateQueueBranchSettingsRequest,
  type UpdateQueueDoctorSettingRequest,
} from '@shifa/contracts';
import { auditEvent, queueSetting, type Tx } from '@shifa/db';
import { and, eq, gt, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { occurrencesById, ruleAt } from '../appointments/index.ts';
import { activeRooms, addDays, branchDoctors, shiftsOf, todayIn } from '../scheduling/index.ts';
import {
  branchValues,
  QUEUE_TICKET_LABEL_KEY,
  QUEUE_TICKET_WIDTH_KEY,
  writeBranchValue,
} from '../settings/index.ts';
import type { Who } from './access.ts';
import { branchZone, occurrencesOn } from './day.ts';

type SettingRow = typeof queueSetting.$inferSelect;
const TICKET_KEYS = [QUEUE_TICKET_WIDTH_KEY, QUEUE_TICKET_LABEL_KEY] as const;
/** How far ahead the doctor's next occurrence and their shifts' summary are looked for. */
const AHEAD_DAYS = 14;
const SUMMARY_DAYS = 7;

const asRule = (rows: readonly SettingRow[]) =>
  rows.map((r) => ({ walkInRule: r.walkInRule, n: r.walkInN, appliesFrom: r.appliesFrom }));

const latest = (dates: readonly (Date | null)[]) =>
  dates.reduce<Date | null>((a, d) => (d !== null && (a === null || d > a) ? d : a), null);

@Injectable()
export class QueueSettingsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  read(who: Who, branchId: string): Promise<QueueSettings> {
    return this.tenants.run(who.scope, async (tx) => {
      const zone = await this.#branch(tx, who, branchId);
      const rows = await this.#rows(tx, branchId);
      const doctors: QueueDoctorSetting[] = [];
      for (const d of await branchDoctors(tx, branchId)) {
        const own = rows.filter((r) => r.memberId === d.memberId);
        doctors.push(await this.#doctorRow(tx, d, own, branchId, zone));
      }
      const tickets = await branchValues(tx, who.scope.tenantId, branchId, TICKET_KEYS);
      return {
        doctors,
        rooms: (await activeRooms(tx, branchId)).map((r) => ({ id: r.id, name: r.name })),
        branch: branchOf(tickets.values),
        updatedAt: latest([...rows.map((r) => r.setAt), tickets.savedAt])?.toISOString() ?? null,
      };
    });
  }

  saveDoctor(
    who: Who,
    memberId: string,
    branchId: string,
    body: UpdateQueueDoctorSettingRequest,
    requestId: string,
  ): Promise<QueueDoctorSettingResult> {
    return this.tenants.run(who.scope, async (tx) => {
      const { zone, stamp } = await this.#begin(tx, who, branchId, body.expectedUpdatedAt);
      const doctor = (await branchDoctors(tx, branchId)).find((d) => d.memberId === memberId);
      if (!doctor) throw new NotFoundException();
      if (
        body.defaultRoomId !== null &&
        !(await activeRooms(tx, branchId)).some((r) => r.id === body.defaultRoomId)
      ) {
        throw new NotFoundException();
      }
      const now = this.clock.now();
      const appliesFrom = await this.#appliesFrom(
        tx,
        who.scope.tenantId,
        memberId,
        branchId,
        zone,
        now,
      );
      const own = (await this.#rows(tx, branchId)).filter((r) => r.memberId === memberId);
      const before = ruleAt(asRule(own), appliesFrom);
      const values = {
        walkInRule: body.walkInRule,
        walkInN: body.n,
        defaultRoomId: body.defaultRoomId,
        setBy: who.scope.userId,
        setAt: stamp,
      };
      if (own.length === 0 || before.rule !== body.walkInRule || before.n !== body.n) {
        await tx
          .insert(queueSetting)
          .values({ tenantId: who.scope.tenantId, memberId, branchId, appliesFrom, ...values })
          .onConflictDoUpdate({
            target: [
              queueSetting.tenantId,
              queueSetting.memberId,
              queueSetting.branchId,
              queueSetting.appliesFrom,
            ],
            set: values,
          });
        // A rule saved for later before this one gives way to it.
        await tx
          .update(queueSetting)
          .set({ walkInRule: body.walkInRule, walkInN: body.n })
          .where(and(this.#of(memberId, branchId), gt(queueSetting.appliesFrom, appliesFrom)));
      }
      // The room applies at once, to every row of the doctor in the branch (G17).
      await tx
        .update(queueSetting)
        .set({ defaultRoomId: body.defaultRoomId, setBy: who.scope.userId, setAt: stamp })
        .where(this.#of(memberId, branchId));
      await tx.insert(auditEvent).values({
        tenantId: who.scope.tenantId,
        actorId: who.scope.userId,
        targetId: memberId,
        event: 'queue.settings_changed',
        requestId,
        data: {
          memberId,
          branchId,
          walkInRule: body.walkInRule,
          n: body.n,
          roomId: body.defaultRoomId,
          later: appliesFrom.getTime() > now.getTime(),
        },
      });
      const rows = (await this.#rows(tx, branchId)).filter((r) => r.memberId === memberId);
      return {
        doctor: await this.#doctorRow(tx, doctor, rows, branchId, zone),
        appliesFrom: appliesFrom.toISOString(),
        updatedAt: stamp.toISOString(),
      };
    });
  }

  saveBranch(
    who: Who,
    branchId: string,
    body: UpdateQueueBranchSettingsRequest,
    requestId: string,
  ): Promise<QueueBranchSettingsResult> {
    return this.tenants.run(who.scope, async (tx) => {
      const { stamp: now } = await this.#begin(tx, who, branchId, body.expectedUpdatedAt);
      const base = { tenantId: who.scope.tenantId, userId: who.scope.userId, branchId, at: now };
      await writeBranchValue(tx, { ...base, key: QUEUE_TICKET_WIDTH_KEY, value: body.ticketWidth });
      await writeBranchValue(tx, { ...base, key: QUEUE_TICKET_LABEL_KEY, value: body.ticketLabel });
      await tx.insert(auditEvent).values({
        tenantId: who.scope.tenantId,
        actorId: who.scope.userId,
        targetId: branchId,
        event: 'queue.settings_changed',
        requestId,
        data: { branchId, ticketWidth: body.ticketWidth, ticketLabel: body.ticketLabel },
      });
      const tickets = await branchValues(tx, who.scope.tenantId, branchId, TICKET_KEYS);
      return { branch: branchOf(tickets.values), updatedAt: now.toISOString() };
    });
  }

  /** The branch's zone where the member sets up the queue (404 elsewhere). */
  async #branch(tx: Tx, who: Who, branchId: string): Promise<string> {
    const { here } = who.permissions.rolesGranting(who.principal, 'queue.setup.manage', branchId);
    if (here.length === 0) throw new NotFoundException();
    return branchZone(tx, branchId);
  }

  /**
   * A save's first steps: the branch, its saves one at a time, 409 `stale`, and the save's stamp
   * (the clock's time, or just after the last save, so every save moves `updatedAt` on).
   */
  async #begin(
    tx: Tx,
    who: Who,
    branchId: string,
    expected: string | null,
  ): Promise<{ zone: string; stamp: Date }> {
    const zone = await this.#branch(tx, who, branchId);
    const name = `shifa.queue_settings:${who.scope.tenantId}:${branchId.toLowerCase()}`;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${name}, 0))`);
    const rows = await this.#rows(tx, branchId);
    const tickets = await branchValues(tx, who.scope.tenantId, branchId, TICKET_KEYS);
    const last = latest([...rows.map((r) => r.setAt), tickets.savedAt]);
    const same =
      expected === null ? last === null : last !== null && Date.parse(expected) === last.getTime();
    const now = this.clock.now();
    if (!same) {
      throw ApiError.stale({ updatedAt: (last ?? now).toISOString(), updatedByName: null });
    }
    const after = last === null ? 0 : last.getTime() + 1;
    return { zone, stamp: new Date(Math.max(now.getTime(), after)) };
  }

  #rows(tx: Tx, branchId: string): Promise<SettingRow[]> {
    return tx.select().from(queueSetting).where(eq(queueSetting.branchId, branchId));
  }

  #of(memberId: string, branchId: string) {
    return and(eq(queueSetting.memberId, memberId), eq(queueSetting.branchId, branchId));
  }

  /** Now, or the start of the doctor's next occurrence while one is live (G16). */
  async #appliesFrom(
    tx: Tx,
    tenantId: string,
    memberId: string,
    branchId: string,
    zone: string,
    now: Date,
  ): Promise<Date> {
    const today = todayIn(zone, { now: () => now });
    const dates = Array.from({ length: AHEAD_DAYS }, (_, i) => addDays(today, i - 1));
    const shifts = await shiftsOf(tx, memberId, branchId, zone, dates);
    // An occurrence of today written in before its start (an early arrival) froze its rule: it
    // counts as started (review 6).
    const todays = await occurrencesOn(tx, tenantId, memberId, branchId, zone, today);
    const frozen = await occurrencesById(
      tx,
      todays.map((o) => o.queueId),
    );
    const started = todays.find(
      (o) => now < o.end && (o.start <= now || frozen.get(o.queueId)?.walkInRule),
    );
    const live = started ?? shifts.find((s) => s.start <= now && now < s.end);
    if (!live) return now;
    return shifts.find((s) => s.start >= live.end)?.start ?? live.end;
  }

  async #doctorRow(
    tx: Tx,
    doctor: { memberId: string; name: string },
    rows: readonly SettingRow[],
    branchId: string,
    zone: string,
  ): Promise<QueueDoctorSetting> {
    const now = this.clock.now();
    const current = ruleAt(asRule(rows), now);
    const future = rows
      .filter((r) => r.appliesFrom > now)
      .sort((a, b) => b.appliesFrom.getTime() - a.appliesFrom.getTime())[0];
    const pending =
      future && (future.walkInRule !== current.rule || future.walkInN !== current.n)
        ? {
            walkInRule: future.walkInRule,
            n: future.walkInN,
            appliesFrom: future.appliesFrom.toISOString(),
          }
        : null;
    const today = todayIn(zone, { now: () => now });
    const dates = Array.from({ length: SUMMARY_DAYS }, (_, i) => addDays(today, i));
    const shifts = await shiftsOf(tx, doctor.memberId, branchId, zone, dates);
    const room = [...rows].sort((a, b) => b.setAt.getTime() - a.setAt.getTime())[0];
    return {
      memberId: doctor.memberId,
      name: doctor.name,
      modesSummary: {
        modes: SHIFT_MODES.filter((m) => shifts.some((s) => s.mode === m)),
        weekdays: [...new Set(shifts.map((s) => new Date(`${s.date}T00:00:00Z`).getUTCDay()))].sort(
          (a, b) => a - b,
        ),
      },
      walkInRule: current.rule,
      n: current.n,
      defaultRoomId: room?.defaultRoomId ?? null,
      pending,
    };
  }
}

function branchOf(values: ReadonlyMap<string, unknown>): QueueBranchSettings {
  return {
    ticketWidth: values.get(QUEUE_TICKET_WIDTH_KEY) as QueueTicketWidth,
    ticketLabel: values.get(QUEUE_TICKET_LABEL_KEY) as QueueTicketLabel,
  };
}
