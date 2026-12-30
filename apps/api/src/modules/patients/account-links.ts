// The links of patients' accounts to a chart (A-11a-04, A-11b-04; spec A-11b criteria 7 to 12, 39, 71;
// ADR-0063): what lets an account read the chart's appointments, and with `file` its papers. The
// file opens for the holder's own chart, for a child's until the day it turns 18, or by the adult's
// consent; whatever closes it stays closed until somebody agrees again. Every opening, move, change
// and end is audited by ids. Row security of the papers reads `access`, so it is `file` only while
// the file is open. What a change of the chart does to them is in `link-changes.ts`.
import {
  type ConsentWay,
  chartLink,
  healthSharing,
  type LinkEndReason,
  type LinkWhy,
  type PersonRelationName,
  type Tx,
} from '@shifa/db';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { type AuditData, audit } from './chart-input.ts';
import type { ChartRow } from './charts.ts';
import { type NameParts, sameName, sameYear, yearOf } from './same-person.ts';

export type LinkRow = typeof chartLink.$inferSelect;
/** Who a chart says somebody is. */
export type ChartIdentity = Pick<
  ChartRow,
  'givenName' | 'fatherName' | 'familyName' | 'sex' | 'birthDate' | 'birthDateEstimated'
>;
/** One of an account's people, as the account says. */
export interface AccountIdentity extends NameParts {
  relation: PersonRelationName;
  sex: ChartRow['sex'];
  birthDate: string;
  birthDateEstimated: boolean;
  /** The holder said later that they are somebody else. */
  renamedAt: Date | null;
}
/** Who changes a link, in the clinic of the scope. */
export interface LinkActor {
  scope: RequestScope;
  requestId: string;
  now: Date;
}

const ADULT_YEARS = 18;
const isDay = (day: string) => new Date(`${day}T00:00:00Z`).toISOString().startsWith(day);

/** The day somebody turns 18; of an estimated date the earliest it may be, so nothing stays open. */
export function adultOn(birth: { birthDate: string; birthDateEstimated: boolean }): string {
  const years = ADULT_YEARS - (birth.birthDateEstimated ? 1 : 0);
  const year = String(yearOf(birth.birthDate) + years);
  const day = `${year}${birth.birthDate.slice(4)}`;
  // Born on 29 February.
  return Number.isNaN(Date.parse(day)) || !isDay(day) ? `${year}-03-01` : day;
}

/**
 * The day from which somebody signs for themselves at the clinic; of an estimated date the latest it may
 * be, for a signature of one under 18 is worth nothing (B-02-09). `adultOn` looks the other way.
 */
export const signsFrom = ({ birthDate }: { birthDate: string }): string =>
  adultOn({ birthDate, birthDateEstimated: false });

/** Under 18 on `today` (Damascus). */
export const isMinor = (
  birth: { birthDate: string; birthDateEstimated: boolean },
  today: string,
): boolean => today < adultOn(birth);

/** Whether the file is open today. A child's closes on its 18th birthday, whatever is stored. */
export function openWhy(
  link: Pick<LinkRow, 'access' | 'why'>,
  chart: Pick<ChartRow, 'birthDate' | 'birthDateEstimated'>,
  today: string,
): LinkWhy | null {
  if (link.access !== 'file') return null;
  return link.why === 'child' && !isMinor(chart, today) ? null : link.why;
}

/** The person and the chart agree on the sex and the birth year. */
export const agrees = (person: AccountIdentity, chart: ChartIdentity): boolean =>
  person.sex === chart.sex &&
  sameYear(yearOf(person.birthDate), {
    day: chart.birthDate,
    estimated: chart.birthDateEstimated || person.birthDateEstimated,
  });

/** Why the file opens without anybody's consent, or null. */
export function opensAs(
  person: AccountIdentity,
  chart: ChartIdentity,
  today: string,
): 'holder' | 'child' | null {
  if (!agrees(person, chart)) return null;
  if (person.relation !== 'self') return isMinor(chart, today) ? 'child' : null;
  const named = { ...chart, familyName: chart.familyName ?? '' };
  return person.renamedAt === null && sameName(person, named) ? 'holder' : null;
}

type LinkEvent =
  | 'patient.app_link_opened'
  | 'patient.app_link_moved'
  | 'patient.app_link_access'
  | 'patient.app_link_ended';

export const record = (
  tx: Tx,
  { scope, requestId }: LinkActor,
  event: LinkEvent,
  link: Pick<LinkRow, 'id' | 'patientId'>,
  data: AuditData,
): Promise<void> =>
  audit(tx, scope, event, link.patientId, requestId, {
    linkId: link.id,
    ...(scope.actor === undefined ? {} : { actor: scope.actor }),
    ...data,
  });

/** The clinic, or who agreed before, closed the chart to that account or number. */
export const isClosure = (link: LinkRow): boolean =>
  link.fileClosedAt !== null ||
  link.endReason === 'phone_not_theirs' ||
  link.endReason === 'by_mistake';

/**
 * Since when a chart with these links, the newest first, is closed to an account or to its number,
 * whichever account has it now; null: it is not, or somebody agreed since.
 */
export function isClosedTo(
  links: readonly LinkRow[],
  of: Pick<LinkRow, 'accountId' | 'phoneHmac'>,
): Date | null {
  const last = links.find(
    (l) => l.accountId === of.accountId || (of.phoneHmac !== null && l.phoneHmac === of.phoneHmac),
  );
  return last && isClosure(last) ? (last.fileClosedAt ?? last.endedAt) : null;
}

export interface NewLink {
  accountId: string;
  personId: string;
  patientId: string;
  /** `linkPhoneKey` of the account's proven number; null: it has none. */
  phoneHmac: string | null;
  relation: PersonRelationName;
  /** Why the file opens; null: the appointments alone. */
  why: LinkWhy | null;
  how: 'booking' | 'match' | 'code' | 'reception';
  consent?: { way: ConsentWay; from?: string; by?: string } | undefined;
  commandId?: string | undefined;
}

/**
 * Links a chart; the person's link to another chart here ends. A file that was closed to this
 * account, or to its number, stays closed until somebody agrees again.
 */
export async function openLink(tx: Tx, actor: LinkActor, of: NewLink): Promise<LinkRow> {
  const { scope, now } = actor;
  const { tenantId, userId } = scope;
  const { accountId, personId, patientId, phoneHmac, consent } = of;
  const mine = and(eq(chartLink.accountId, accountId), eq(chartLink.personId, personId));
  const before = await tx
    .select()
    .from(chartLink)
    .where(and(mine, isNull(chartLink.endedAt)));
  for (const link of before) await endLink(tx, actor, link);
  const closedAt = consent ? null : isClosedTo(await lastLinksOfChart(tx, patientId), of);
  const why = closedAt === null ? of.why : null;
  const staff = of.how === 'reception';
  const [link] = await tx
    .insert(chartLink)
    .values({
      tenantId,
      accountId,
      personId,
      patientId,
      phoneHmac,
      relation: of.relation,
      access: why === null ? 'appointments' : 'file',
      why,
      linkedBy: staff ? 'staff' : 'self',
      linkedByUser: staff ? userId : null,
      fileClosedAt: closedAt,
      commandId: of.commandId ?? null,
      createdAt: now,
      ...(consent
        ? {
            consentAt: now,
            consentWay: consent.way,
            consentBy: consent.by ?? null,
            consentFrom: consent.from ?? null,
          }
        : {}),
    })
    .returning();
  if (!link) throw new Error('chart link not written');
  await record(tx, actor, 'patient.app_link_opened', link, { how: of.how, file: why ?? 'none' });
  return link;
}

/**
 * Booked with a number this clinic has no proof of (ADR-0069), and nobody agreed to it since: it shows
 * its own bookings, and reaches no older chart.
 */
export const isUnproven = (link: LinkRow): boolean =>
  link.linkedBy === 'self' && link.phoneHmac === null && link.consentAt === null;

/**
 * The number of an unproven link is proven now, and the year agreed as for a chart that was found: it
 * opens as that one would, unless the chart was closed to the account or to its number.
 */
export async function proveLink(
  tx: Tx,
  actor: LinkActor,
  link: LinkRow,
  of: { phoneHmac: string; why: LinkWhy | null; commandId: string },
): Promise<LinkRow> {
  const { phoneHmac, commandId } = of;
  const others = (await lastLinksOfChart(tx, link.patientId)).filter((l) => l.id !== link.id);
  const closedAt = isClosedTo(others, { accountId: link.accountId, phoneHmac });
  const why = closedAt === null ? of.why : null;
  const [row] = await tx
    .update(chartLink)
    .set({ phoneHmac, fileClosedAt: closedAt })
    .where(and(eq(chartLink.id, link.id), isNull(chartLink.endedAt)))
    .returning();
  return setFile(tx, actor, row ?? link, { why, commandId, because: 'proven' });
}

/** Closes or opens the file of an open link; `null` closes it. */
export async function setFile(
  tx: Tx,
  actor: LinkActor,
  link: LinkRow,
  to: {
    why: LinkWhy | null;
    /** Somebody closed it: only a consent opens it again. */
    closed?: boolean;
    consent?: { way: ConsentWay; from?: string; by?: string };
    commandId?: string;
    because:
      | 'stopped'
      | 'consent'
      | 'proven'
      | 'adult'
      | 'renamed'
      | 'corrected'
      | 'merged'
      | 'recovered';
  },
): Promise<LinkRow> {
  const { why, consent, because } = to;
  const [row] = await tx
    .update(chartLink)
    .set({
      why,
      access: why === null ? 'appointments' : 'file',
      fileClosedAt: why !== null ? null : to.closed === true ? actor.now : link.fileClosedAt,
      consentAt: consent ? actor.now : null,
      consentWay: consent?.way ?? null,
      consentBy: consent?.by ?? null,
      consentFrom: consent?.from ?? null,
      version: link.version + 1,
      ...(to.commandId === undefined ? {} : { commandId: to.commandId }),
    })
    .where(and(eq(chartLink.id, link.id), isNull(chartLink.endedAt)))
    .returning();
  if (!row) return link;
  await record(tx, actor, 'patient.app_link_access', row, { file: why ?? 'none', because });
  if (why === null) await endGiven(tx, actor, link);
  return row;
}

/** Nobody sees a file by the word of an account whose own it is no more. */
async function endGiven(tx: Tx, actor: LinkActor, giver: LinkRow): Promise<void> {
  if (giver.why !== 'holder') return;
  const given = and(
    eq(chartLink.patientId, giver.patientId),
    eq(chartLink.why, 'consent'),
    eq(chartLink.consentFrom, giver.accountId),
    isNull(chartLink.endedAt),
  );
  for (const link of await tx.select().from(chartLink).where(given)) {
    await setFile(tx, actor, link, { why: null, closed: true, because: 'stopped' });
  }
}

export async function endLink(
  tx: Tx,
  actor: LinkActor,
  link: LinkRow,
  by: { reason?: LinkEndReason; commandId?: string } = {},
): Promise<void> {
  const { scope, now } = actor;
  const ended = await tx
    .update(chartLink)
    .set({
      endedAt: now,
      endReason: by.reason ?? null,
      endedBy: scope.actor === undefined ? scope.userId : null,
      version: link.version + 1,
      ...(by.commandId === undefined ? {} : { commandId: by.commandId }),
    })
    .where(and(eq(chartLink.id, link.id), isNull(chartLink.endedAt)))
    .returning({ id: chartLink.id });
  if (ended.length === 0) return;
  await record(tx, actor, 'patient.app_link_ended', link, {
    ...(by.reason === undefined ? {} : { reason: by.reason }),
  });
  await endGiven(tx, actor, link);
  // Nobody goes on telling of a chart they are not linked to.
  const told = await tx
    .update(healthSharing)
    .set({ shared: false, updatedAt: now })
    .where(and(eq(healthSharing.personId, link.personId), eq(healthSharing.shared, true)))
    .returning({ patientId: healthSharing.patientId });
  for (const { patientId } of told) {
    await audit(tx, scope, 'patient.health_stopped', patientId, actor.requestId);
  }
}

/** The open links of a chart, the oldest first; held for a change with `lock`. */
export async function linksOfChart(tx: Tx, patientId: string, lock = false): Promise<LinkRow[]> {
  const query = tx
    .select()
    .from(chartLink)
    .where(and(eq(chartLink.patientId, patientId), isNull(chartLink.endedAt)))
    .orderBy(asc(chartLink.createdAt), asc(chartLink.id));
  return lock ? query.for('update') : query;
}

/** The links a chart has and had, the newest first. */
export const lastLinksOfChart = (tx: Tx, patientId: string): Promise<LinkRow[]> =>
  tx
    .select()
    .from(chartLink)
    .where(eq(chartLink.patientId, patientId))
    .orderBy(desc(chartLink.createdAt), desc(chartLink.id))
    .limit(200);
