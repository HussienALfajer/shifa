// The links of patients' accounts to a chart (A-11a-04, A-11b-04; spec A-11b criteria 7 to 12, 39, 71;
// ADR-0063): what lets an account read the chart's appointments, and with `file` its papers. The
// file opens for the holder's own chart, for a child's until the day it turns 18, or by the adult's
// consent; whatever closes it stays closed until somebody agrees again. Every opening, move, change
// and end is audited by ids. Row security of the papers reads `access`, so it is `file` only while
// the file is open.
import {
  type ConsentWay,
  chartLink,
  chartLinkAttempt,
  healthSharing,
  type LinkEndReason,
  type LinkWhy,
  type PersonRelationName,
  type Tx,
} from '@shifa/db';
import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { addAppNews } from '../realtime/index.ts';
import { damascusDay } from '../usage/index.ts';
import { type AuditData, audit } from './chart-input.ts';
import type { ChartRow } from './charts.ts';
import { type NameParts, sameName, sameYear, yearOf } from './same-person.ts';

export type LinkRow = typeof chartLink.$inferSelect;
type Holder = Pick<ChartRow, 'contactPhone' | 'birthDate' | 'birthDateEstimated'>;
type Whole = Holder & Pick<ChartRow, 'sex' | 'givenName' | 'fatherName' | 'familyName'>;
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
  const year = yearOf(birth.birthDate) + ADULT_YEARS - (birth.birthDateEstimated ? 1 : 0);
  const day = `${year}${birth.birthDate.slice(4)}`;
  // Born on 29 February.
  return Number.isNaN(Date.parse(day)) || !isDay(day) ? `${year}-03-01` : day;
}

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

type Birth = Pick<ChartRow, 'birthDate' | 'birthDateEstimated'>;
/** Birth years that agree: an estimate may be one off. */
function sameBirthYear(a: Birth, b: Birth): boolean {
  const apart = Math.abs(yearOf(a.birthDate) - yearOf(b.birthDate));
  return apart <= (a.birthDateEstimated || b.birthDateEstimated ? 1 : 0);
}

/** Whether the two charts have one phone and birth years that agree. */
export const sameHolder = (a: Holder, b: Holder): boolean =>
  a.contactPhone === b.contactPhone && sameBirthYear(a, b);

/** Whether a file that is open on `a` may stay open once it is `b`'s: the sex too, and one's own name. */
function sameWhole(a: Whole, b: Whole, why: LinkWhy | null): boolean {
  const name = (chart: Whole) => ({ ...chart, familyName: chart.familyName ?? '' });
  return sameHolder(a, b) && a.sex === b.sex && (why !== 'holder' || sameName(name(a), name(b)));
}

type LinkEvent =
  | 'patient.app_link_opened'
  | 'patient.app_link_moved'
  | 'patient.app_link_access'
  | 'patient.app_link_ended';

const record = (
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

export interface NewLink {
  accountId: string;
  personId: string;
  patientId: string;
  relation: PersonRelationName;
  /** Why the file opens; null: the appointments alone. */
  why: LinkWhy | null;
  how: 'booking' | 'match' | 'code' | 'reception';
  consent?: { way: ConsentWay; from?: string; by?: string } | undefined;
  commandId?: string | undefined;
}

/**
 * Links a chart; the person's link to another chart here ends. A file that was closed to this
 * account stays closed until somebody agrees again.
 */
export async function openLink(tx: Tx, actor: LinkActor, of: NewLink): Promise<LinkRow> {
  const { scope, now } = actor;
  const { tenantId, userId } = scope;
  const { accountId, personId, patientId, consent } = of;
  const mine = and(eq(chartLink.accountId, accountId), eq(chartLink.personId, personId));
  const before = await tx
    .select()
    .from(chartLink)
    .where(and(mine, isNull(chartLink.endedAt)));
  for (const link of before) await endLink(tx, actor, link);
  const [closed] = await tx
    .select({ at: chartLink.fileClosedAt })
    .from(chartLink)
    .where(
      and(
        eq(chartLink.accountId, accountId),
        eq(chartLink.patientId, patientId),
        isNotNull(chartLink.fileClosedAt),
      ),
    )
    .orderBy(desc(chartLink.createdAt))
    .limit(1);
  const stays = consent === undefined && closed !== undefined;
  const why = stays ? null : of.why;
  const staff = of.how === 'reception';
  const [link] = await tx
    .insert(chartLink)
    .values({
      tenantId,
      accountId,
      personId,
      patientId,
      relation: of.relation,
      access: why === null ? 'appointments' : 'file',
      why,
      linkedBy: staff ? 'staff' : 'self',
      linkedByUser: staff ? userId : null,
      fileClosedAt: stays ? closed.at : null,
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
    because: 'stopped' | 'consent' | 'adult' | 'renamed' | 'corrected' | 'merged';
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
  return row;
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

/**
 * The chart has another phone: a link that shows its appointments stood on that phone, and ends. One
 * whose file is open stood on who the person is: it stays, marked, and its holder is told.
 */
export async function phoneChanged(tx: Tx, actor: LinkActor, patientId: string): Promise<void> {
  for (const link of await linksOfChart(tx, patientId, true)) {
    if (link.access === 'appointments') {
      await endLink(tx, actor, link);
      continue;
    }
    await tx
      .update(chartLink)
      .set({ phoneChangedAt: actor.now, version: link.version + 1 })
      .where(eq(chartLink.id, link.id));
    await addAppNews(tx, {
      tenantId: actor.scope.tenantId,
      kind: 'chart_phone_changed',
      accountId: link.accountId,
      linkId: link.id,
      now: actor.now,
    });
  }
}

/**
 * The clinic corrected who the chart is of. With another sex, birth year or given name it may be
 * somebody else's now, so every open file closes, a consent's too; the link and its appointments stay.
 */
export async function identityChanged(
  tx: Tx,
  actor: LinkActor,
  before: ChartRow,
  after: ChartRow,
): Promise<void> {
  const only = ({ givenName }: ChartRow) => ({ givenName, fatherName: null, familyName: '-' });
  const stands =
    before.sex === after.sex && sameBirthYear(before, after) && sameName(only(before), only(after));
  if (stands) return;
  for (const link of await linksOfChart(tx, after.id, true)) {
    if (link.access !== 'file') continue;
    await fileDoubted(tx, actor, link, { chart: after, because: 'corrected' });
  }
}

/** Closes a file until reception opens it again, a child's too: only a closed one may ask for that. */
const fileDoubted = (
  tx: Tx,
  actor: LinkActor,
  link: LinkRow,
  { chart, because }: { chart: Birth; because: 'corrected' | 'merged' },
) => {
  const closed = isMinor(chart, damascusDay(actor.now));
  return setFile(tx, actor, link, { why: null, closed, because });
};

/** The links a chart has and had, the newest first. */
export const lastLinksOfChart = (tx: Tx, patientId: string): Promise<LinkRow[]> =>
  tx
    .select()
    .from(chartLink)
    .where(eq(chartLink.patientId, patientId))
    .orderBy(desc(chartLink.createdAt), desc(chartLink.id))
    .limit(200);

/**
 * Before a merge moves the other chart's links to `keep` (criterion 11's edge): those whose phone or
 * birth year `merged` does not carry end, or lose the file when it was open. An account linked to
 * both keeps the narrower of the two accesses, until somebody agrees again.
 */
export async function settleMergedLinks(
  tx: Tx,
  actor: LinkActor,
  of: { keep: ChartRow; other: ChartRow; merged: Whole },
): Promise<void> {
  const { keep, other, merged } = of;
  const closedTo = new Set<string>();
  const open: LinkRow[] = [];
  for (const chart of [keep, other]) {
    for (const link of await linksOfChart(tx, chart.id, true)) {
      if (link.access === 'file') {
        if (sameWhole(chart, merged, link.why)) open.push(link);
        else await fileDoubted(tx, actor, link, { chart: merged, because: 'merged' });
      } else if (sameHolder(chart, merged)) {
        closedTo.add(link.accountId);
      } else {
        await endLink(tx, actor, link);
      }
    }
  }
  for (const link of open) {
    if (closedTo.has(link.accountId)) {
      await fileDoubted(tx, actor, link, { chart: merged, because: 'merged' });
    }
  }
}

/** The tries that did not agree with the chart count no more. */
export async function linkTriesOver(tx: Tx, patientId: string): Promise<void> {
  await tx.delete(chartLinkAttempt).where(eq(chartLinkAttempt.patientId, patientId));
}

/** Moves the open links of a chart to the one it goes into; ended ones stay where they were. */
export async function moveLinks(
  tx: Tx,
  actor: LinkActor,
  of: { from: string; to: string },
): Promise<void> {
  for (const link of await linksOfChart(tx, of.from, true)) {
    const [row] = await tx
      .update(chartLink)
      .set({ patientId: of.to, mergedFrom: of.from, version: link.version + 1 })
      .where(eq(chartLink.id, link.id))
      .returning();
    if (row) await record(tx, actor, 'patient.app_link_moved', row, { from: of.from });
  }
}
