// A plan as its reader gets it (spec B-02a criteria 9, 14, 22; the B-02 screen contract's shared
// shapes): `DentalPlan` for who reads the notes, `DeskPlan` for reception, whose type has no draft,
// record, note or reason. Amounts only for who sees the prices of the plan's branch.
import {
  type DentalPlan,
  type DeskPlan,
  type Money,
  type PlanDraft,
  type PlanItem,
  PlanTotalDiscount,
} from '@shifa/contracts';
import { membership, type Tx } from '@shifa/db';
import { netOf, ownDiscountOf, totalsOf } from '@shifa/dental-plans';
import type { Currency } from '@shifa/money';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { userNames } from '../billing/index.ts';
import { isDentist } from '../clinical/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { type PlanMember, seesPrices } from './plan-access.ts';
import { allowedOn } from './plan-allowed.ts';
import type { PlanLine, PricedDraft } from './plan-lines.ts';
import type { PlanNow } from './plan-state.ts';
import { type AnswerView, answersOf } from './plans-store.ts';

export const moneyOf = (currency: Currency, minor: bigint): Money => ({
  currency,
  minor: minor.toString(),
});

const Discounts = z.array(PlanTotalDiscount);
const totalsIn = (lines: readonly PlanLine[]): NonNullable<DentalPlan['totals']> =>
  totalsOf(lines).map(({ currency, before, net, accepted }) => ({
    currency,
    before: moneyOf(currency, before),
    net: moneyOf(currency, net),
    accepted: moneyOf(currency, accepted),
  }));

const shownOf = (line: PlanLine) => ({
  ...{ id: line.id, name: line.name, teeth: [...line.teeth], area: line.area, phase: line.phase },
  ...{ choice: line.choice, state: line.state, minutes: line.minutes },
});
const amountsOf = (line: PlanLine) => {
  const { currency, discount } = line;
  return {
    unitPrice: moneyOf(currency, line.unitPrice),
    priceSource: line.priceSource,
    discount: discount && { ...discount, amount: moneyOf(currency, ownDiscountOf(line)) },
    part: moneyOf(currency, line.part),
    net: moneyOf(currency, netOf(line)),
  };
};
const itemOf = (line: PlanLine, prices: boolean, allowed: PlanItem['allowed']): PlanItem => ({
  ...shownOf(line),
  ...{ serviceId: line.serviceId, plain: line.plain, recordIds: [...line.recordIds] },
  ...{ count: line.count, per: line.per, doneOn: line.doneOn, allowed },
  ...(prices ? amountsOf(line) : {}),
});

const draftView = ({ stored, lines, all }: PricedDraft, prices: boolean): PlanDraft => ({
  phases: stored.phases,
  items: lines.map((l) => itemOf(l, prices, [])),
  ...(prices ? { totals: totalsIn(all), totalDiscounts: stored.totalDiscounts } : {}),
  discountReasonCode: prices ? (stored.approval?.reason ?? null) : null,
});

interface Dentist {
  readonly id: string;
  readonly name: string;
  readonly active: boolean;
}
async function dentistNamed(tx: Tx, id: string): Promise<Dentist> {
  const [row] = await tx
    .select({ name: membership.displayName })
    .from(membership)
    .where(eq(membership.id, id));
  if (!row) throw new Error('a plan without its dentist');
  return { id, name: row.name, active: await isDentist(tx, id) };
}

function planView(
  member: PlanMember,
  chart: ClinicalChart,
  now: PlanNow,
  {
    dentist,
    names,
    answers,
  }: { dentist: Dentist; names: Map<string, string>; answers: AnswerView[] },
): DentalPlan {
  const { row, offer } = now.kept;
  const prices = seesPrices(member.who, row.branchId);
  const allowed = allowedOn(member, now, chart);
  const nameOf = (userId: string) => names.get(userId) ?? null;
  const first = offer === null ? now.draft && draftView(now.draft, prices) : null;
  const offered = offer && {
    phases: offer.phases.map((name) => ({ name })),
    items: now.lines.map((l) => itemOf(l, prices, allowed.item(l))),
    ...(prices
      ? { totals: totalsIn(now.lines), totalDiscounts: Discounts.parse(offer.discounts) }
      : {}),
    discountReasonCode: prices ? offer.discountReasonCode : null,
  };
  const body = offered ?? first;
  if (!body) throw new Error('a plan with neither a draft nor an offer');
  return {
    ...{ id: row.id, version: row.version, name: row.name, state: now.state, dentist },
    branchId: row.branchId,
    ...body,
    offer: offer && {
      number: offer.number,
      offeredAt: offer.offeredAt.toISOString(),
      validUntil: offer.validUntil,
      documentId: offer.documentId,
    },
    answersVersion: row.answersVersion,
    draftOf: offer && now.draft && draftView(now.draft, prices),
    renewal: now.renewal && draftView(now.renewal, prices),
    answers: answers.map(({ at, offerNumber, how, recordedBy, guardian, items }) => ({
      ...{ at: at.toISOString(), offerNumber, how, byName: nameOf(recordedBy), guardian, items },
    })),
    stopped:
      row.stoppedAt === null || row.stoppedBy === null || row.stopReason === null
        ? null
        : {
            at: row.stoppedAt.toISOString(),
            byName: nameOf(row.stoppedBy),
            reason: row.stopReason,
          },
    allowed: allowed.plan,
  };
}

/** The plans with the names in them, for a caller that has written the row of the read. */
export async function planViews(
  tx: Tx,
  member: PlanMember,
  chart: ClinicalChart,
  plans: readonly PlanNow[],
): Promise<DentalPlan[]> {
  const answers = await answersOf(
    tx,
    plans.map((p) => p.kept.row.id),
  );
  const names = await userNames(tx, [
    ...answers.map((a) => a.recordedBy),
    ...plans.map((p) => p.kept.row.stoppedBy),
  ]);
  const dentists = new Map<string, Dentist>();
  for (const { kept } of plans) {
    const { dentistMemberId: id } = kept.row;
    if (!dentists.has(id)) dentists.set(id, await dentistNamed(tx, id));
  }
  return plans.map((now) => {
    const { id, dentistMemberId } = now.kept.row;
    const dentist = dentists.get(dentistMemberId);
    if (!dentist) throw new Error('a plan without its dentist');
    const of = answers.filter((a) => a.planId === id);
    return planView(member, chart, now, { dentist, names, answers: of });
  });
}

export async function planOne(
  tx: Tx,
  member: PlanMember,
  chart: ClinicalChart,
  plan: PlanNow,
): Promise<DentalPlan> {
  const [view] = await planViews(tx, member, chart, [plan]);
  if (!view) throw new Error('a plan and no view of it');
  return view;
}

/** What reception reads of an offered plan (criterion 22). */
export async function deskPlan(tx: Tx, { who }: PlanMember, now: PlanNow): Promise<DeskPlan> {
  const { row, offer } = now.kept;
  if (!offer) throw new Error('a plan for the desk that was never offered');
  const prices = seesPrices(who, row.branchId);
  const { name: dentistName } = await dentistNamed(tx, row.dentistMemberId);
  return {
    ...{ id: row.id, name: row.name, state: now.state, dentistName, branchId: row.branchId },
    ...{ offerNumber: offer.number, documentId: offer.documentId, validUntil: offer.validUntil },
    answersVersion: row.answersVersion,
    phases: offer.phases.map((name) => ({ name })),
    items: now.lines.map((l) => ({
      ...shownOf(l),
      ...(prices ? { net: moneyOf(l.currency, netOf(l)) } : {}),
    })),
    ...(prices ? { totals: totalsIn(now.lines) } : {}),
  };
}
