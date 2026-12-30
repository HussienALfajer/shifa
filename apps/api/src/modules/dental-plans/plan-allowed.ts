// What a member may do with a plan and each of its treatments now, as its answer says it (spec B-02a
// criteria 4, 10, 13; the B-02 screen contract's `allowed`). The writes ask the same again.
import type { DentalPlan, PlanItem } from '@shifa/contracts';
import type { ClinicalChart } from '../patients/index.ts';
import { acceptsIn, type PlanMember, writesPlansIn } from './plan-access.ts';
import type { PlanInApp } from './plan-app.ts';
import type { PlanLine } from './plan-lines.ts';
import { askedOf, type PlanNow, toOffer } from './plan-state.ts';

const ANSWERED = ['offered', 'accepted', 'declined'];
/**
 * Whether the patient can still say something of a treatment of `lines`, as far as it and the other
 * choices of its place go: one that was done or is on an invoice settled them all.
 */
export function isSayable(line: PlanLine, lines: readonly PlanLine[]): boolean {
  const settles = (l: PlanLine) => l.charged !== null || l.state === 'done';
  const { choice } = line;
  return (
    ANSWERED.includes(line.state) &&
    !line.isOver &&
    line.charged === null &&
    (choice === null || !lines.some((l) => l.choice?.groupId === choice.groupId && settles(l)))
  );
}
/** Treatments the patient can still say something of: offered, and their own offer not over. */
export function answerable({ kept, today, lines }: PlanNow, line: PlanLine): boolean {
  const item = kept.items.find((i) => i.id === line.id);
  return item !== undefined && today <= item.validUntil && isSayable(line, lines);
}

/** What the desk may do too, wherever the plan is read. */
export function deskAllowedOn(
  { who, pack }: PlanMember,
  { kept: { row }, lines }: PlanNow,
  chart: Pick<ClinicalChart, 'state'>,
): ('agree' | 'reduce')[] {
  const open = pack && chart.state === 'active' && row.stoppedAt === null;
  if (!open || who.principal.support !== undefined) return [];
  const may = (key: 'billing.charge' | 'billing.void') =>
    who.permissions.holdsIn(who.principal, key, row.branchId);
  const agrees = lines.some((l) => l.state === 'accepted' && l.charged === null);
  const reduces = lines.some((l) => l.charged !== null && l.state !== 'done');
  return [
    ...(agrees && may('billing.charge') ? (['agree'] as const) : []),
    ...(reduces && may('billing.void') ? (['reduce'] as const) : []),
  ];
}

export interface Allowed {
  readonly plan: DentalPlan['allowed'];
  readonly item: (line: PlanLine) => PlanItem['allowed'];
}
export function allowedOn(
  member: PlanMember,
  now: PlanNow,
  chart: ClinicalChart,
  { maySend }: Pick<PlanInApp, 'maySend'>,
): Allowed {
  const { row, offer } = now.kept;
  const open = chart.state === 'active' && row.stoppedAt === null;
  const writes = open && writesPlansIn(member, row.branchId);
  const own = writes && member.dentist === row.dentistMemberId;
  const answers =
    open &&
    offer !== null &&
    member.pack &&
    acceptsIn(member.who, row.branchId) &&
    now.lines.some((l) => answerable(now, l));
  const next = toOffer(now);
  const left = now.lines.filter((l) => l.state !== 'done' && l.state !== 'cancelled');
  return {
    plan: [
      ...(own ? (['write'] as const) : []),
      ...(own && next !== null && askedOf(next).length > 0 ? (['offer'] as const) : []),
      ...(answers ? (['answer'] as const) : []),
      ...(maySend ? (['send'] as const) : []),
      ...(own && (left.length > 0 || now.draft !== null) ? (['stop'] as const) : []),
      ...(writes && !own ? (['take_over'] as const) : []),
      ...deskAllowedOn(member, now, chart),
    ],
    item: (line) => [
      ...(answers && answerable(now, line) ? (['answer'] as const) : []),
      ...(own && left.includes(line) ? (['stop'] as const) : []),
    ],
  };
}
