// «المواعيد» (spec A-04 criteria 1, 18, 37; slice A-04-05 part 3): the branch's day by doctor or by
// room, one doctor's week and the month, each in one read. Access: `appointments.view` in the
// branch (a branch the member does not read answers 404); only the doctor role there → their own
// column (`scope: "own"`; another doctor's id answers 404). `needsMovingCount` with
// `appointments.manage` in the branch only; `includePhone` needs it too (403 otherwise).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type CalendarCard,
  type CalendarDay,
  type CalendarMonth,
  type CalendarWeek,
  timeOf,
} from '@shifa/contracts';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, eq, gte, inArray, lt, ne } from 'drizzle-orm';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { chartPhones, chartVisibility } from '../patients/index.ts';
import {
  activeRooms,
  addDays,
  appointmentBranch,
  branchClosures,
  branchDoctors,
  branchHasSchedule,
  type DoctorMovingFacts,
  dayBounds,
  doctorMovingFacts,
  memberOfUser,
  todayIn,
  wallClockOf,
} from '../scheduling/index.ts';
import { type AppointmentRow, cardsOf } from './appointment-store.ts';
import { notAnAskedMove } from './approval.ts';
import { manageReachOrNull, rolesIn } from './booking-access.ts';
import { bandTime, type Column, columnOf, type DayRows } from './calendar-columns.ts';
import { MovingService } from './moving.service.ts';
import { similarSeen } from './online-detail.ts';
import { holdMarks } from './online-holds.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** One view's frame: the branch, its zone, the doctors shown and whose scope. */
interface Frame {
  tx: Tx;
  who: Who;
  branchId: string;
  zone: string;
  scope: 'all' | 'own';
  doctors: { memberId: string; name: string }[];
  /** The charts among ids the member may see ("my patients only"). */
  visible: (ids: readonly string[]) => Promise<Set<string>>;
}

@Injectable()
export class CalendarService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MovingService) private readonly moving: MovingService,
  ) {}

  /** The branch read, the scope and the doctors shown (404 for a doctor outside them). */
  async #frame(tx: Tx, who: Who, branchId: string, doctorId?: string): Promise<Frame> {
    const { here } = who.permissions.rolesGranting(who.principal, 'appointments.view', branchId);
    if (here.length === 0) throw new NotFoundException();
    const branch = await appointmentBranch(tx, branchId);
    if (!branch) throw new NotFoundException();
    // "My patients only" limits a member who is a doctor and not an owner, whatever other roles
    // they hold (A-03 criterion 11): they read their own calendar only (security review M1).
    const charts = await chartVisibility(tx, who.scope, rolesIn(who.principal, branchId));
    const scope = here.every((r) => r === 'doctor') || charts.limited ? 'own' : 'all';
    let doctors = await branchDoctors(tx, branchId);
    if (scope === 'own') {
      const me = await memberOfUser(tx, who.scope.userId);
      doctors = doctors.filter((d) => d.memberId === me);
    }
    if (doctorId !== undefined) {
      doctors = doctors.filter((d) => d.memberId === doctorId);
      if (doctors.length === 0) throw new NotFoundException();
    }
    return { tx, who, branchId, zone: branch.timeZone, scope, doctors, visible: charts.visible };
  }

  /** The member's needs-moving count in the branch, or null without `appointments.manage`. */
  async #count(frame: Frame): Promise<number | null> {
    const reach = manageReachOrNull(frame.who.permissions, frame.who.principal, frame.branchId);
    if (reach === null) return null;
    const me = reach === 'own' ? await memberOfUser(frame.tx, frame.who.scope.userId) : null;
    if (reach === 'own' && me === null) return 0;
    return (await this.moving.entries(frame.tx, { branchId: frame.branchId, memberId: me })).length;
  }

  /** The doctors' active appointments of the branch on `dates`, with their cards. */
  async #rows(
    frame: Frame,
    dates: readonly string[],
    includePhone: boolean,
    /** Every doctor's, those who left the branch too (the room view; review N2). */
    everyDoctor = false,
  ) {
    const first = dates[0] ?? '';
    const from = dayBounds(first, frame.zone).start;
    const to = dayBounds(dates.at(-1) ?? first, frame.zone).end;
    const ids = frame.doctors.map((d) => d.memberId);
    if (ids.length === 0 && !everyDoctor)
      return { rows: [] as AppointmentRow[], cards: new Map<string, CalendarCard>() };
    const rows = await frame.tx
      .select()
      .from(appointment)
      .where(
        and(
          eq(appointment.branchId, frame.branchId),
          everyDoctor ? undefined : inArray(appointment.memberId, ids),
          ne(appointment.status, 'cancelled'),
          gte(appointment.startsAt, from),
          lt(appointment.startsAt, to),
        ),
      )
      .orderBy(asc(appointment.startsAt), asc(appointment.queueNumber), asc(appointment.id));
    const visible = await frame.visible(rows.map((r) => r.patientId));
    const cards = await this.#cards(frame.tx, rows, includePhone, visible);
    const online = rows.filter((r) => r.source === 'web' || r.source === 'app');
    const similar = await similarSeen(
      frame.tx,
      frame.who,
      frame.branchId,
      online.map((r) => r.patientId),
    );
    for (const [id, card] of cards) {
      if (similar.has(card.patient.id)) cards.set(id, { ...card, similar: true });
    }
    return { rows, cards };
  }

  /** The cards; a chart the member may not see is named by its file number only. */
  async #cards(
    tx: Tx,
    rows: readonly AppointmentRow[],
    includePhone: boolean,
    visible: ReadonlySet<string>,
  ) {
    const cards = (await cardsOf(tx, rows, this.clock.now())).map((c) =>
      // A-05-02 (security review L3): a hidden chart's no-show count is hidden with its name.
      visible.has(c.patient.id)
        ? c
        : { ...c, patient: { ...c.patient, displayName: '', noShowCount: 0 } },
    );
    const phones = includePhone
      ? await chartPhones(
          tx,
          rows.map((r) => r.patientId).filter((id) => visible.has(id)),
        )
      : new Map<string, string>();
    return new Map<string, CalendarCard>(
      cards.map((c) => {
        const phone = phones.get(c.patient.id);
        return [
          c.id,
          includePhone && phone !== undefined
            ? { ...c, patient: { ...c.patient, contactPhone: phone } }
            : c,
        ];
      }),
    );
  }

  /** The rows of one doctor on one date (a slot by its wall date, a queue number by its date). */
  #dayRows(frame: Frame, rows: readonly AppointmentRow[], memberId: string, date: string): DayRows {
    const own = rows.filter((r) => r.memberId === memberId);
    return {
      slots: own.filter(
        (r) => r.queueNumber === null && wallClockOf(r.startsAt, frame.zone).date === date,
      ),
      queued: own.filter((r) => r.queueNumber !== null && r.queueDate === date),
    };
  }

  async #facts(frame: Frame, dates: readonly string[]): Promise<Map<string, DoctorMovingFacts>> {
    const out = new Map<string, DoctorMovingFacts>();
    for (const d of frame.doctors) {
      out.set(
        d.memberId,
        await doctorMovingFacts(frame.tx, d.memberId, frame.branchId, frame.zone, dates),
      );
    }
    return out;
  }

  day(
    who: Who,
    q: {
      branchId: string;
      date?: string | undefined;
      doctorId?: string | undefined;
      groupBy?: 'doctor' | 'room' | undefined;
      includePhone?: boolean | undefined;
    },
  ): Promise<CalendarDay> {
    if (
      q.includePhone === true &&
      manageReachOrNull(who.permissions, who.principal, q.branchId) === null
    ) {
      throw new ApiError(403, 'forbidden');
    }
    return this.tenants.run(who.scope, async (tx) => {
      const frame = await this.#frame(tx, who, q.branchId, q.doctorId);
      const today = todayIn(frame.zone, this.clock);
      const date = q.date ?? today;
      const { rows, cards } = await this.#rows(frame, [date], q.includePhone === true);
      const facts = await this.#facts(frame, [date]);
      const doctors = frame.doctors.map((d) => {
        const f = facts.get(d.memberId);
        const column: Column = f
          ? columnOf(date, f, this.#dayRows(frame, rows, d.memberId, date), cards)
          : { shifts: [], blocked: [], appointments: [], queues: [] };
        return { memberId: d.memberId, name: d.name, specialty: null, ...column };
      });
      const rooms =
        q.groupBy === 'room'
          ? await this.#roomColumns(frame, date, facts, q.includePhone === true, { rows, cards })
          : [];
      const [closure] = await branchClosures(tx, q.branchId, date, date);
      return {
        timeZone: frame.zone,
        date,
        today: date === today,
        scope: frame.scope,
        doctors,
        rooms,
        holds: await this.#holds(frame, date),
        closure: closure ? { reason: closure.reason } : null,
        needsMovingCount: await this.#count(frame),
        // Any doctor of the branch, whatever the filter (review N4).
        hasAnySchedule: await branchHasSchedule(tx, q.branchId),
      };
    });
  }

  /** «يُحجز الآن من الإنترنت» that day with the doctors shown (A-11a criterion 60). */
  #holds(frame: Frame, date: string): Promise<CalendarDay['holds']> {
    const { start: from, end: to } = dayBounds(date, frame.zone);
    return holdMarks(frame.tx, {
      memberIds: frame.doctors.map((d) => d.memberId),
      branchId: frame.branchId,
      from,
      to,
      now: this.clock.now(),
    });
  }

  /**
   * The room view (improvement 7): a column per active room, its working band the branch's
   * opening span that day (the doctors' shifts, first start to last end), and every slot booking
   * in the room, a doctor's who left the branch too (review N2, N3); a doctor reads their own.
   */
  async #roomColumns(
    frame: Frame,
    date: string,
    facts: ReadonlyMap<string, DoctorMovingFacts>,
    includePhone: boolean,
    own: { rows: AppointmentRow[]; cards: Map<string, CalendarCard> },
  ): Promise<CalendarDay['rooms']> {
    const { rows, cards } =
      frame.scope === 'all' ? await this.#rows(frame, [date], includePhone, true) : own;
    const shifts = [...facts.values()].flatMap((f) => f.shifts.filter((s) => s.date === date));
    const span =
      shifts.length === 0
        ? null
        : {
            start: timeOf(Math.min(...shifts.map((s) => s.startMinute))),
            end: bandTime(Math.max(...shifts.map((s) => s.endMinute))),
          };
    return (await activeRooms(frame.tx, frame.branchId)).map((r, order) => ({
      ...r,
      order,
      span,
      appointments: rows.flatMap((row) => {
        const card = cards.get(row.id);
        return row.roomId === r.id && row.queueNumber === null && card ? [card] : [];
      }),
    }));
  }

  week(who: Who, q: { branchId: string; doctorId: string; from: string }): Promise<CalendarWeek> {
    return this.tenants.run(who.scope, async (tx) => {
      const frame = await this.#frame(tx, who, q.branchId, q.doctorId);
      const today = todayIn(frame.zone, this.clock);
      const dates = Array.from({ length: 7 }, (_, i) => addDays(q.from, i));
      const { rows, cards } = await this.#rows(frame, dates, false);
      const facts = (await this.#facts(frame, dates)).get(q.doctorId);
      return {
        timeZone: frame.zone,
        scope: frame.scope,
        days: dates.map((date) => ({
          date,
          today: date === today,
          ...(facts
            ? columnOf(date, facts, this.#dayRows(frame, rows, q.doctorId, date), cards)
            : { shifts: [], blocked: [], appointments: [], queues: [] }),
        })),
        needsMovingCount: await this.#count(frame),
      };
    });
  }

  month(
    who: Who,
    q: { branchId: string; month: string; doctorId?: string | undefined },
  ): Promise<CalendarMonth> {
    return this.tenants.run(who.scope, async (tx) => {
      const frame = await this.#frame(tx, who, q.branchId, q.doctorId);
      const today = todayIn(frame.zone, this.clock);
      const dates = monthGrid(q.month);
      const facts = await this.#facts(frame, dates);
      const rows = await this.#monthRows(frame, dates);
      const closures = await branchClosures(tx, q.branchId, dates[0] ?? '', dates.at(-1) ?? '');
      return {
        timeZone: frame.zone,
        days: dates.map((date) => {
          const closure = closures.find((c) => c.from <= date && date <= c.to);
          const onDate = rows.filter(
            (r) => (r.queueDate ?? wallClockOf(r.startsAt, frame.zone).date) === date,
          );
          const shifts = [...facts.values()].flatMap((f) =>
            f.shifts.filter((s) => s.date === date),
          );
          const queueShifts = shifts.filter((s) => s.mode === 'queue');
          return {
            date,
            inMonth: date.startsWith(q.month),
            today: date === today,
            appointmentCount: onDate.length,
            closure: closure ? { reason: closure.reason } : null,
            leave: frame.doctors.filter((d) =>
              (facts.get(d.memberId)?.leaves ?? []).some(
                (e) => e.dateFrom <= date && date <= e.dateTo,
              ),
            ),
            off: shifts.length === 0,
            queueFill:
              queueShifts.length === 0
                ? null
                : {
                    taken: onDate.filter((r) => r.queueNumber !== null && !r.overbooked).length,
                    capacity: queueShifts.reduce((n, s) => n + (s.capacity ?? 0), 0),
                  },
          };
        }),
      };
    });
  }

  /** The month's active appointments of the doctors shown (no cards: counts only). */
  async #monthRows(frame: Frame, dates: readonly string[]): Promise<AppointmentRow[]> {
    const ids = frame.doctors.map((d) => d.memberId);
    if (ids.length === 0) return [];
    return frame.tx
      .select()
      .from(appointment)
      .where(
        and(
          eq(appointment.branchId, frame.branchId),
          inArray(appointment.memberId, ids),
          ne(appointment.status, 'cancelled'),
          // A-11a-04: a move asked for is the appointment it would move, counted once.
          notAnAskedMove,
          gte(appointment.startsAt, dayBounds(dates[0] ?? '', frame.zone).start),
          lt(appointment.startsAt, dayBounds(dates.at(-1) ?? '', frame.zone).end),
        ),
      );
  }
}

/** The month's weeks shown, Saturday first (OD-61): 5 or 6 rows of 7 dates. */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 1) % 7;
  const start = addDays(first, -weekday);
  const [y = 0, m = 0] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const out: string[] = [];
  for (let d = start; ; d = addDays(d, 1)) {
    out.push(d);
    if (d >= last && out.length % 7 === 0) break;
  }
  return out;
}
