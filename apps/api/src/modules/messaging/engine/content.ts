// What a message says (spec A-09 criteria 4, 5, 12; slice A-09-03): built from the rows as they are
// when it leaves, never stored. `messageText` of the contracts puts the values in, as the owner's
// live sample does. No value here is an appointment type, a service, an amount or a file number, so
// none can reach a text. Nothing of a text, a name or a phone is logged or thrown.
import {
  type MessageValues,
  messageName,
  messagePhone,
  messageText,
  ORIGINAL_WORDINGS,
  SAMPLE_VALUES,
} from '@shifa/contracts';
import {
  branch,
  type MessageEventKey,
  membership,
  messageWordingSet,
  patient,
  queueDelay,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { addDays, todayIn, wallClockOf } from '../../scheduling/index.ts';
import { damascusDay } from '../../usage/index.ts';
import { clinicNameOf } from '../state.ts';
import type { MessageRow } from './ledger.ts';
import type { AppChartPhone } from './ports.ts';
import { placeOf } from './timing.ts';

/** From Saturday, as `wallClockOf` counts the days. */
const DAYS = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

const weekdayOf = (date: string): string =>
  // getUTCDay: Sunday 0 … Saturday 6 → Saturday 0 … Friday 6.
  DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7] ?? '';

/** «غدًا الخميس 24/12», or without the first word for a day further on. */
export function dayWords(date: string, today: string): string {
  const [, month = '', day = ''] = date.split('-');
  const plain = `${weekdayOf(date)} ${String(Number(day))}/${String(Number(month))}`;
  if (date === today) return `اليوم ${plain}`;
  return date === addDays(today, 1) ? `غدًا ${plain}` : plain;
}

/** The made-up values of a sample read or sent now: its appointment is tomorrow. */
export function sampleValues(now: Date): Required<MessageValues> {
  const today = damascusDay(now);
  return { ...SAMPLE_VALUES, day: dayWords(addDays(today, 1), today) };
}

/** «10:15», or a number with the time it is expected at. */
export function timeWords(
  of: { startsAt: Date; queueNumber: number | null; expectedAt: Date | null },
  zone: string,
): string {
  const time = wallClockOf(of.expectedAt ?? of.startsAt, zone).time;
  return of.queueNumber === null ? time : `رقم ${String(of.queueNumber)} (نحو ${time})`;
}

export interface Wordings {
  version: number;
  items: readonly string[];
}

/** The clinic's wordings of each event now; an event it never saved has Shifa's own, version 0. */
export async function wordingsNow(
  tx: Tx,
  events: readonly MessageEventKey[],
): Promise<ReadonlyMap<MessageEventKey, Wordings>> {
  const keys = [...new Set(events)];
  if (keys.length === 0) return new Map();
  const rows = await tx
    .selectDistinctOn([messageWordingSet.event])
    .from(messageWordingSet)
    .where(inArray(messageWordingSet.event, keys))
    .orderBy(messageWordingSet.event, desc(messageWordingSet.version));
  const own = new Map(rows.map((r) => [r.event, r]));
  return new Map(
    keys.map((e) => [e, own.get(e) ?? { version: 0, items: ORIGINAL_WORDINGS[e] }] as const),
  );
}

export interface ChartFacts {
  givenName: string;
  phone: string;
}

export interface TextFacts {
  clinic: string;
  /** The clinic's linked number, for a branch without a phone of its own. */
  number: string | null;
  branches: ReadonlyMap<string, { name: string; phone: string | null; zone: string }>;
  doctors: ReadonlyMap<string, string>;
  charts: ReadonlyMap<string, ChartFacts>;
  delays: ReadonlyMap<string, number>;
  wordings: ReadonlyMap<MessageEventKey, Wordings>;
}

type Subject = Pick<MessageRow, 'event' | 'patientId' | 'branchId' | 'doctorMemberId' | 'delayId'>;

const distinct = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id) => id !== null)),
];

/** All that the texts of `rows` need, in a few reads. */
export async function textFacts(
  tx: Tx,
  tenantId: string,
  rows: readonly Subject[],
  number: string | null,
): Promise<TextFacts> {
  const branchIds = distinct(rows.map((r) => r.branchId));
  const doctorIds = distinct(rows.map((r) => r.doctorMemberId));
  const delayIds = distinct(rows.map((r) => r.delayId));
  const branches =
    branchIds.length === 0
      ? []
      : await tx
          .select({ id: branch.id, name: branch.name, phone: branch.phone, zone: branch.timeZone })
          .from(branch)
          .where(inArray(branch.id, branchIds));
  const doctors =
    doctorIds.length === 0
      ? []
      : await tx
          .select({ id: membership.id, name: membership.displayName })
          .from(membership)
          .where(inArray(membership.id, doctorIds));
  const delays =
    delayIds.length === 0
      ? []
      : await tx
          .select({ id: queueDelay.id, minutes: queueDelay.minutes })
          .from(queueDelay)
          .where(and(inArray(queueDelay.id, delayIds), eq(queueDelay.kind, 'minutes')));
  return {
    clinic: await clinicNameOf(tx, tenantId),
    number,
    branches: new Map(branches.map((b) => [b.id, b])),
    doctors: new Map(doctors.map((d) => [d.id, d.name])),
    charts: await chartFacts(
      tx,
      rows.map((r) => r.patientId),
    ),
    delays: new Map(delays.map((d) => [d.id, d.minutes ?? 0])),
    wordings: await wordingsNow(
      tx,
      rows.map((r) => r.event),
    ),
  };
}

/** The chart's name and its phone now: a changed phone gets the messages that still wait. */
export async function chartFacts(
  tx: Tx,
  patientIds: readonly string[],
): Promise<ReadonlyMap<string, ChartFacts>> {
  const ids = distinct(patientIds);
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: patient.id, givenName: patient.givenName, phone: patient.contactPhone })
    .from(patient)
    .where(inArray(patient.id, ids));
  return new Map(rows.map((r) => [r.id, r]));
}

/** The charts with the phone their messages go to, as the patient app asks for them. */
export const chartPhones = (charts: ReadonlyMap<string, ChartFacts>): AppChartPhone[] =>
  [...charts].map(([patientId, { phone }]) => ({ patientId, phoneE164: phone }));

/** The message's text, and which wording it is: the clinic's wordings take turns. */
export function textOf(
  row: Pick<
    MessageRow,
    | 'event'
    | 'key'
    | 'patientId'
    | 'branchId'
    | 'doctorMemberId'
    | 'delayId'
    | 'subjectAt'
    | 'queueNumber'
    | 'expectedAt'
    | 'dueDay'
  >,
  facts: TextFacts,
  now: Date,
): { text: string; version: number; index: number } {
  const place = facts.branches.get(row.branchId);
  const zone = place?.zone ?? 'UTC';
  const today = todayIn(zone, { now: () => now });
  const values: MessageValues = {
    name: messageName(facts.charts.get(row.patientId)?.givenName ?? ''),
    clinic: messageName(facts.clinic),
    branch: messageName(place?.name ?? ''),
    branch_phone: messagePhone(place?.phone ?? facts.number ?? ''),
    doctor: messageName(facts.doctors.get(row.doctorMemberId ?? '') ?? ''),
  };
  if (row.subjectAt !== null) {
    const { subjectAt, queueNumber } = row;
    const at = row.expectedAt ?? subjectAt;
    values.day = dayWords(wallClockOf(at, zone).date, today);
    values.time = timeWords({ startsAt: subjectAt, queueNumber, expectedAt: row.expectedAt }, zone);
    const minutes = facts.delays.get(row.delayId ?? '') ?? 0;
    values.new_time = wallClockOf(new Date(at.getTime() + minutes * 60_000), zone).time;
  } else if (row.dueDay !== null) {
    values.day = dayWords(row.dueDay, today);
  }
  const { version, items } = facts.wordings.get(row.event) ?? {
    version: 0,
    items: ORIGINAL_WORDINGS[row.event],
  };
  const index = Math.floor(placeOf(`${row.key}:${row.patientId}`) * items.length);
  return { text: messageText(items[index] ?? items[0] ?? '', values), version, index };
}
