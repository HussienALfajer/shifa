// What a change of the chart does to the accounts linked to it (spec A-11b criteria 7, 8, 11, 71; slice
// A-11b-04; OD-295): another phone, another person's name on it, a merge. Nothing here opens a file:
// each keeps the narrower of what there was.
import { chartLink, chartLinkAttempt, type LinkWhy, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { addAppNews } from '../realtime/index.ts';
import { damascusDay } from '../usage/index.ts';
import {
  endLink,
  isClosedTo,
  isClosure,
  isMinor,
  isUnproven,
  type LinkActor,
  type LinkRow,
  lastLinksOfChart,
  linksOfChart,
  record,
  setFile,
} from './account-links.ts';
import { type ChartRow, linkPhoneKey } from './charts.ts';
import { sameName, yearOf } from './same-person.ts';

type Phones = Pick<ChartRow, 'contactPhone' | 'secondPhone'>;
type Birth = Pick<ChartRow, 'birthDate' | 'birthDateEstimated'>;
type Holder = Birth & Pick<ChartRow, 'contactPhone'>;
type Whole = Holder & Pick<ChartRow, 'sex' | 'givenName' | 'fatherName' | 'familyName'>;

/** Birth years that agree: an estimate may be one off. */
function sameBirthYear(a: Birth, b: Birth): boolean {
  const apart = Math.abs(yearOf(a.birthDate) - yearOf(b.birthDate));
  return apart <= (a.birthDateEstimated || b.birthDateEstimated ? 1 : 0);
}

/** Whether the two charts have one phone and birth years that agree. */
const sameHolder = (a: Holder, b: Holder): boolean =>
  a.contactPhone === b.contactPhone && sameBirthYear(a, b);

/** Whether a file that is open on `a` may stay open once it is `b`'s: the sex too, and one's own name. */
function sameWhole(a: Whole, b: Whole, why: LinkWhy | null): boolean {
  const name = (chart: Whole) => ({ ...chart, familyName: chart.familyName ?? '' });
  return sameHolder(a, b) && a.sex === b.sex && (why !== 'holder' || sameName(name(a), name(b)));
}

/** What links know a chart's numbers by. */
const phoneKeysOf = ({ contactPhone, secondPhone }: Phones, key: Buffer): string[] =>
  [contactPhone, secondPhone].flatMap((p) => (p === null ? [] : [linkPhoneKey(key, p)]));

/**
 * The chart has other phones. A link that shows its appointments stood on the account's number: with
 * that number gone from the chart it ends. Every other link stays, marked when the chart's own number
 * is another now, and its holder is told.
 */
export async function phonesChanged(
  tx: Tx,
  actor: LinkActor,
  of: { id: string; before: Phones; after: Phones; key: Buffer },
): Promise<void> {
  const [had, has] = [phoneKeysOf(of.before, of.key), phoneKeysOf(of.after, of.key)];
  const isOther = of.before.contactPhone !== of.after.contactPhone;
  for (const link of await linksOfChart(tx, of.id, true)) {
    const own = link.phoneHmac;
    if (own !== null && has.includes(own)) continue;
    const gone = own === null ? isOther : had.includes(own);
    if (link.access === 'appointments' && gone) {
      await endLink(tx, actor, link);
      continue;
    }
    if (!gone && !isOther) continue;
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

/**
 * Before a merge moves the other chart's links to `keep` (criterion 11's edge): those whose phone or
 * birth year `merged` does not carry end, or lose the file when it was open. An account linked to
 * both keeps the narrower of the two accesses, and one that either chart was closed to stays so, its
 * link ended or not, until somebody agrees again.
 */
export async function settleMergedLinks(
  tx: Tx,
  actor: LinkActor,
  of: { keep: ChartRow; other: ChartRow; merged: Whole },
): Promise<void> {
  const { keep, other, merged } = of;
  const were = {
    [keep.id]: await lastLinksOfChart(tx, keep.id),
    [other.id]: await lastLinksOfChart(tx, other.id),
  };
  const narrow = new Set<string>();
  const open: { link: LinkRow; there: readonly LinkRow[] }[] = [];
  for (const chart of [keep, other]) {
    const there = were[chart === keep ? other.id : keep.id] ?? [];
    for (const link of await linksOfChart(tx, chart.id, true)) {
      if (isUnproven(link)) {
        await endLink(tx, actor, link);
      } else if (link.access === 'file') {
        if (sameWhole(chart, merged, link.why)) open.push({ link, there });
        else await fileDoubted(tx, actor, link, { chart: merged, because: 'merged' });
      } else if (sameHolder(chart, merged)) {
        narrow.add(link.accountId);
      } else {
        await endLink(tx, actor, link);
      }
    }
  }
  for (const { link, there } of open) {
    if (isClosedTo(there, link) !== null) {
      await setFile(tx, actor, link, { why: null, closed: true, because: 'merged' });
    } else if (narrow.has(link.accountId)) {
      await fileDoubted(tx, actor, link, { chart: merged, because: 'merged' });
    }
  }
}

/**
 * Before the bookings of a chart that an online booking made join `existing`, or the two are merged: an
 * account goes on to that chart only where its number and birth year are the chart's (A-11b criterion
 * 8), whichever of the two stays; a number that a member wrote on it later says nothing of the
 * account's. Two charts of the clinic's own may narrow a file to the appointments; here even those
 * would be somebody else's. `key`: the one that links know a number by.
 */
export async function endLinksOfOther(
  tx: Tx,
  actor: LinkActor,
  { online, existing, key }: { online: ChartRow; existing: ChartRow; key: Buffer },
): Promise<void> {
  const isSame = sameHolder(online, existing);
  const has = phoneKeysOf(existing, key);
  for (const link of await linksOfChart(tx, online.id, true)) {
    if (!isSame || standsOnOldPhone(link, has)) await endLink(tx, actor, link);
  }
}

/**
 * Of an account that added the chart itself, by a number that is the chart's own no more or is none of
 * `has`; nobody agreed since.
 */
const standsOnOldPhone = (link: LinkRow, has: readonly string[]): boolean =>
  link.linkedBy === 'self' &&
  link.consentAt === null &&
  (link.phoneChangedAt !== null || (link.phoneHmac !== null && !has.includes(link.phoneHmac)));

/** The tries that did not agree with the chart count no more. */
export async function linkTriesOver(tx: Tx, patientId: string): Promise<void> {
  await tx.delete(chartLinkAttempt).where(eq(chartLinkAttempt.patientId, patientId));
}

/**
 * Moves a chart's links to the one it goes into: the open ones, and the ended ones that say to whom it
 * was closed. The rest of its past stays where it was.
 */
export async function moveLinks(
  tx: Tx,
  actor: LinkActor,
  of: { from: string; to: string },
): Promise<void> {
  const links = (await lastLinksOfChart(tx, of.from)).toReversed();
  for (const link of links.filter((l) => l.endedAt === null || isClosure(l))) {
    const [row] = await tx
      .update(chartLink)
      .set({ patientId: of.to, mergedFrom: of.from, version: link.version + 1 })
      .where(eq(chartLink.id, link.id))
      .returning();
    if (row) await record(tx, actor, 'patient.app_link_moved', row, { from: of.from });
  }
}
