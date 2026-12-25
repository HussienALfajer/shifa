// Who hears of a doctor's delay, and how (spec A-09 criteria 7, 47, 54; SCH-25; slice A-09-03), in
// the queue's own transaction. The queue says who is booked and has not arrived; this says who gets
// the message by itself before their time, who needs a member's hand and who must be called, and
// writes it. A delay recorded later replaces whatever an earlier one still had waiting.
import type { DelayAudience, DelayTold } from '@shifa/contracts';
import { message, messageTask, type TaskReason, type Tx } from '@shifa/db';
import { and, eq, inArray, or } from 'drizzle-orm';
import { bookedCharts } from '../../patients/index.ts';
import { sessionRow } from '../session-store.ts';
import { type AppointmentRow, expectedAt } from './appointments.ts';
import { type Carrier, carrierOf, refusalOf, wordsOf } from './carrier.ts';
import { chartFacts, textFacts, textOf } from './content.ts';
import { sentLastHour } from './counts.ts';
import {
  closeTasks,
  doneByHand,
  drop,
  eventsOn,
  type MessageRow,
  type NewMessage,
  plan,
  REACHED,
  toTasks,
  URGENT,
} from './ledger.ts';
import { HOURLY_CAP, quietEnd } from './timing.ts';

const MINUTE = 60_000;
/** A message takes its time to be read: later than this, only a call helps. */
const CALL_BEFORE = 15 * MINUTE;
/** Between two messages, as an average of the gap (ADR-0036). */
const USUAL_GAP = 40_000;

type Way = DelayAudience['people'][number]['way'];

export interface DelayOf {
  tenantId: string;
  branchId: string;
  zone: string;
  /** Booked or confirmed for the shift, and not arrived. */
  people: readonly AppointmentRow[];
  /** How late the doctor is; 0 for a delay that is over. */
  minutes: number;
  /** Every delay of the shift since the last one that was cleared, before this one. */
  earlier: readonly string[];
  now: Date;
}

interface Planned {
  person: AppointmentRow;
  way: Way;
  reason: TaskReason | null;
}

/** The person's time with the delay: after it the news is of no use. */
const newTime = (person: AppointmentRow, minutes: number): Date =>
  new Date(expectedAt(person).getTime() + minutes * MINUTE);

/** How each would hear of it; those told by themselves in the order of their times. */
async function waysOf(tx: Tx, of: DelayOf, carrier: Carrier): Promise<Planned[]> {
  const { now, zone } = of;
  const people = of.people
    .filter((p) => newTime(p, of.minutes) > now)
    .sort((a, b) => expectedAt(a).getTime() - expectedAt(b).getTime());
  const charts = await chartFacts(
    tx,
    people.map((p) => p.patientId),
  );
  const words = await wordsOf(
    tx,
    [...charts.values()].map((c) => c.phone),
    carrier.session?.numberE164 ?? null,
  );
  const recent = (await sentLastHour(tx, now)).map((d) => d.getTime());
  let next = Math.max(quietEnd(now, zone).getTime(), carrier.session?.nextSendAt?.getTime() ?? 0);
  return people.map((person) => {
    const at = expectedAt(person).getTime();
    const refusal = refusalOf(words.get(charts.get(person.patientId)?.phone ?? ''), carrier.state);
    if (refusal === 'opted_out') return { person, way: 'call' as const, reason: refusal };
    if (at - now.getTime() < CALL_BEFORE) {
      return { person, way: 'call' as const, reason: 'too_late' as const };
    }
    if (refusal !== null) return { person, way: 'manual' as const, reason: refusal };
    // The hour's cap: the one that leaves the window makes room.
    const oldest = recent[recent.length - HOURLY_CAP];
    const leaves = Math.max(next, oldest === undefined ? 0 : oldest + 60 * MINUTE);
    if (leaves + 5 * MINUTE > at)
      return { person, way: 'call' as const, reason: 'too_late' as const };
    recent.push(leaves);
    next = leaves + USUAL_GAP;
    return { person, way: 'automatic' as const, reason: null };
  });
}

const counted = (ways: readonly { way: Way }[]) => ({
  automatic: ways.filter((w) => w.way === 'automatic').length,
  manual: ways.filter((w) => w.way === 'manual').length,
  call: ways.filter((w) => w.way === 'call').length,
});

/** Who would be told of the delay; nothing is written. Names only with `names`. */
export async function delayAudience(tx: Tx, of: DelayOf, names: boolean): Promise<DelayAudience> {
  const carrier = await carrierOf(tx, of.tenantId, of.now);
  const eventOn = (await eventsOn(tx)).has('delay');
  const none = { total: 0, automatic: 0, manual: 0, call: 0, people: [], text: null };
  if (!eventOn) return { ...none, eventOn, whatsapp: carrier.state, alreadyTold: 0 };
  const ways = await waysOf(tx, of, carrier);
  const told = await reachedBy(tx, of.earlier);
  const facts = await textFacts(
    tx,
    of.tenantId,
    ways.map(({ person }) => subjectOf(person, null)),
    carrier.session?.numberE164 ?? null,
  );
  // Two patients may share a given name: who calls reads the whole one.
  const whole = names
    ? await bookedCharts(
        tx,
        ways.map(({ person }) => person.patientId),
      )
    : new Map<string, { displayName: string }>();
  const first = ways[0]?.person;
  return {
    total: ways.length,
    ...counted(ways),
    people: ways.map(({ person, way }) => ({
      appointmentId: person.id,
      name: names ? (whole.get(person.patientId)?.displayName ?? null) : null,
      startsAt: expectedAt(person).toISOString(),
      way,
    })),
    // It holds a name: only for who may send.
    text:
      first === undefined || !names
        ? null
        : textOf(
            subjectOf(first, PREVIEW),
            { ...facts, delays: new Map([[PREVIEW, of.minutes]]) },
            of.now,
          ).text,
    eventOn,
    whatsapp: carrier.state,
    alreadyTold: ways.filter(({ person }) => told.has(person.id)).length,
  };
}

const PREVIEW = 'preview';

/** The fields a delay's text is built from. */
const subjectOf = (person: AppointmentRow, delayId: string | null) => ({
  event: 'delay' as const,
  key: `delay:${person.id}`,
  patientId: person.patientId,
  branchId: person.branchId,
  doctorMemberId: person.memberId,
  delayId,
  subjectAt: person.startsAt,
  queueNumber: person.queueNumber,
  expectedAt: person.queueExpectedAt,
  dueDay: null,
});

/** What earlier delays of the shift still had waiting is over: another was recorded, or none is. */
export async function endDelays(tx: Tx, delayIds: readonly string[], now: Date): Promise<void> {
  if (delayIds.length === 0) return;
  // First the clinic's row, then its messages: the worker's order.
  await sessionRow(tx, { lock: true });
  const rows = await tx
    .select({ id: message.id, branchId: message.branchId, state: message.state })
    .from(message)
    .where(
      and(
        inArray(message.delayId, [...delayIds]),
        inArray(message.state, ['waiting', 'manual', 'maybe']),
      ),
    );
  await drop(
    tx,
    rows.filter((r) => r.state !== 'maybe'),
    'replaced',
    now,
  );
  await closeTasks(
    tx,
    rows.filter((r) => r.state === 'maybe').map((r) => r.id),
    now,
  );
}

/** Tells the people of the shift of the delay `delayId`; false while the clinic's switch is off. */
export async function tellDelay(tx: Tx, of: DelayOf, delayId: string): Promise<boolean> {
  if (!(await eventsOn(tx)).has('delay')) return false;
  await write(tx, of, { event: 'delay', delayId, people: of.people });
  return true;
}

/** The delay is over: tells only those who heard of it, with their first time (criterion 47). */
export async function tellCleared(tx: Tx, of: DelayOf, delayId: string): Promise<boolean> {
  if (!(await eventsOn(tx)).has('delay_cleared')) return false;
  const told = await reachedBy(tx, of.earlier);
  const people = of.people.filter((p) => told.has(p.id));
  await write(tx, of, { event: 'delay_cleared', delayId, people });
  return true;
}

async function write(
  tx: Tx,
  of: DelayOf,
  what: { event: 'delay' | 'delay_cleared'; delayId: string; people: readonly AppointmentRow[] },
): Promise<void> {
  const { now, zone } = of;
  const { event, delayId, people } = what;
  const carrier = await carrierOf(tx, of.tenantId, now, { lock: true });
  const ways = await waysOf(tx, { ...of, people }, carrier);
  const from = quietEnd(now, zone).getTime();
  const reasons = new Map<string, TaskReason>();
  const rows = ways.map(({ person, reason }, i): NewMessage => {
    const key = `${event}:${delayId}:${person.id}`;
    if (reason !== null) reasons.set(key, reason);
    return {
      tenantId: of.tenantId,
      ...subjectOf(person, delayId),
      event,
      key,
      appointmentId: person.id,
      priority: URGENT,
      // One after another in the order of their times.
      dueAt: new Date(reason === null ? from + i : now.getTime()),
      latestAt: expectedAt(person),
      endsAt: newTime(person, of.minutes),
    };
  });
  const written = await plan(tx, rows, now);
  await toTasks(
    tx,
    written.flatMap((row) => {
      const reason = reasons.get(row.key);
      return reason === undefined ? [] : [{ row, reason }];
    }),
    now,
  );
}

/** The appointments whose people an earlier message of these delays reached, or may have. */
async function reachedBy(tx: Tx, delayIds: readonly string[]): Promise<ReadonlySet<string>> {
  if (delayIds.length === 0) return new Set();
  const rows = await tx
    .select({ id: message.appointmentId })
    .from(message)
    .where(
      and(
        inArray(message.delayId, [...delayIds]),
        eq(message.event, 'delay'),
        // By the clinic's number, or by a member's hand (A-09-04).
        or(inArray(message.state, [...REACHED]), doneByHand(tx)),
      ),
    );
  return new Set(rows.flatMap((r) => (r.id === null ? [] : [r.id])));
}

const CALLS: ReadonlySet<string> = new Set(['too_late', 'opted_out']);
const LEFT: ReadonlySet<string> = new Set(['sent', 'delivered', 'read', 'maybe']);

export interface DelayStanding {
  sent: number;
  total: number;
  manual: number;
  call: number;
}

async function tellings(tx: Tx, delayIds: readonly string[]) {
  if (delayIds.length === 0) return [];
  return tx
    .select({ row: message, reason: messageTask.reason, task: messageTask.state })
    .from(message)
    .leftJoin(messageTask, eq(messageTask.messageId, message.id))
    .where(inArray(message.delayId, [...delayIds]));
}

/** How the messages of each delay stand now; a delay nobody was told of is absent. */
export async function delaysTold(
  tx: Tx,
  delayIds: readonly string[],
): Promise<ReadonlyMap<string, DelayStanding>> {
  const standing = new Map<string, DelayStanding>();
  for (const { row, reason, task } of await tellings(tx, delayIds)) {
    if (row.state === 'dropped' || row.delayId === null) continue;
    const s = standing.get(row.delayId) ?? { sent: 0, total: 0, manual: 0, call: 0 };
    const open = task === 'open' && row.state !== 'maybe';
    s.total += 1;
    if (LEFT.has(row.state) || task === 'done') s.sent += 1;
    else if (open && CALLS.has(reason ?? '')) s.call += 1;
    else if (open) s.manual += 1;
    standing.set(row.delayId, s);
  }
  return standing;
}

/** What `notify` began for this delay, with whom to call. */
export async function delayBegan(tx: Tx, delayId: string): Promise<DelayTold> {
  const rows = (await tellings(tx, [delayId])).filter(({ row }) => row.state !== 'dropped');
  const calls = rows.filter(({ row, reason }) => row.state === 'manual' && CALLS.has(reason ?? ''));
  const manual = rows.filter(
    ({ row, reason }) => row.state === 'manual' && !CALLS.has(reason ?? ''),
  );
  const called = calls.map(({ row }) => row.patientId);
  const charts = await chartFacts(tx, called);
  const whole = await bookedCharts(tx, called);
  const start = (row: MessageRow) => (row.expectedAt ?? row.subjectAt ?? row.endsAt).toISOString();
  return {
    automatic: rows.length - calls.length - manual.length,
    manual: manual.length,
    call: calls.length,
    callList: calls
      .map(({ row }) => ({
        appointmentId: row.appointmentId ?? '',
        name: whole.get(row.patientId)?.displayName ?? '',
        phone: charts.get(row.patientId)?.phone ?? null,
        startsAt: start(row),
      }))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  };
}
