// The offer as its paper says it (spec B-02a criterion 14; slice B-02-02): what is accepted already and
// what is asked, with the prices frozen in it, under the letterhead of the plan's branch and the name
// of its dentist, signed by hand. It says nothing of a diagnosis, a refusal or what was taken off.
import type { Frozen, PlanPaper } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { counted, isAsked, netOf, ownDiscountOf, totalsOf } from '@shifa/dental-plans';
import type { Clock } from '../../platform/clock.ts';
import { paperFrame } from '../clinical/index.ts';
import type { StoredFiles } from '../files/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import type { Signer } from '../print/index.ts';
import type { PlanLine, PricedDraft } from './plan-lines.ts';
import { moneyOf } from './plan-views.ts';
import type { PlanRow } from './plans-store.ts';

/** The print template an offer is issued under. */
const OFFER_PAGE = { url: 'shifa:print/dental-offer', version: 1 } as const;

export function paperOf({ stored, all }: PricedDraft, validUntil: string): PlanPaper {
  const shown = all.filter((l) => l.state === 'accepted' || isAsked(l));
  /** The others of its place were refused or taken off: it is no choice any more. */
  const alone = ({ id, choice }: PlanLine) =>
    !shown.some((o) => o.id !== id && o.choice?.groupId === choice?.groupId);
  // The recommended one was refused or taken off: the one that counts is recommended now.
  const inSums = new Set(counted(shown).map((l) => l.id));
  const led = (group: string) =>
    shown.some((o) => o.choice?.groupId === group && o.choice.recommended);
  const choiceOf = ({ id, choice }: PlanLine) =>
    choice && { ...choice, recommended: led(choice.groupId) ? choice.recommended : inSums.has(id) };
  return {
    validUntil,
    phases: stored.phases.map(({ name }) => ({ name })),
    items: shown.map((l) => ({
      ...{ phase: l.phase, name: l.name, teeth: [...l.teeth], area: l.area, per: l.per },
      count: l.count,
      unitPrice: moneyOf(l.currency, l.unitPrice),
      discount: moneyOf(l.currency, ownDiscountOf(l) + l.part),
      net: moneyOf(l.currency, netOf(l)),
      choice: alone(l) ? null : choiceOf(l),
      accepted: l.state === 'accepted',
    })),
    totals: totalsOf(shown).map(({ currency, before, net }) => ({
      currency,
      before: moneyOf(currency, before),
      net: moneyOf(currency, net),
    })),
  };
}

export async function offerFrozen(
  tx: Tx,
  deps: { clock: Clock; files: StoredFiles },
  { row, chart }: { row: PlanRow; chart: ClinicalChart },
  offer: PlanPaper,
): Promise<{ frozen: Frozen; signer: Signer }> {
  const { tenantId, branchId, dentistMemberId: doctorMemberId } = row;
  const { signer, frame } = await paperFrame(
    tx,
    deps,
    { tenantId, branchId, doctorMemberId, chart },
    { kind: 'report', signing: 'hand' },
  );
  return {
    signer,
    frozen: {
      kind: 'dental_offer',
      ...frame,
      content: { lines: [], advice: null },
      ...{ report: null, mouth: null, offer, consent: null, diagnosis: null, customFields: [] },
      template: { ...OFFER_PAGE },
    },
  };
}
