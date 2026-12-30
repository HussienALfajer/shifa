// The paper of a dental plan's offer on the routes of A-08 (spec B-02a, Permissions; slice B-02-02): it
// holds prices, so who opens or prints it needs `billing.view` beside the key of any other paper, or
// `dental.plans.view`, which opens it without the notes. It is neither cancelled nor replaced; once it no
// longer stands, what is read and printed of it says so.
// A consent (B-02-09) is a page of the clinical record: who opens or prints it also reads the notes. It is
// neither cancelled nor replaced here (its own routes do), and one taken back says so.
import type { PageData } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { ConsentsPort } from './consents-port.ts';
import { cancelledMark, NO_MARK } from './document-paper.ts';
import type { DocumentRow } from './documents-store.ts';
import type { OffersPort } from './offers-port.ts';
import { type ClinicalWho, mayRead } from './visit-access.ts';

/** Whether the member opens the offers of `branchId` as such, whatever else they read. */
export const opensOffers = (who: ClinicalWho, branchId: string): boolean =>
  who.permissions.holdsIn(who.principal, 'dental.plans.view', branchId);

/** Whether a member who reads or prints papers there may see this one too. */
export const seesPaper = (
  who: ClinicalWho,
  { kind, branchId }: Pick<DocumentRow, 'kind' | 'branchId'>,
): boolean => {
  if (kind === 'dental_consent') return mayRead(who, branchId);
  return (
    kind !== 'dental_offer' ||
    opensOffers(who, branchId) ||
    who.permissions.holdsIn(who.principal, 'billing.view', branchId)
  );
};

/** What says of a paper that it does not hold any more. */
export interface Standing {
  readonly offers: OffersPort;
  readonly consents: ConsentsPort;
}
/**
 * «ملغاة», «انتهى هذا العرض» for an offer that no longer stands, or «سُحبت الموافقة»; null while the
 * paper does.
 */
export async function endedMark(
  tx: Tx,
  { offers, consents }: Standing,
  row: DocumentRow,
): Promise<PageData['mark']> {
  const cancelled = cancelledMark(row);
  if (cancelled) return cancelled;
  if (row.kind === 'dental_consent') {
    const back = (await consents.withdrawn(tx, [row.id])).get(row.id);
    return back ? { ...NO_MARK, kind: 'withdrawn', withdrawnOn: back.on } : null;
  }
  if (row.kind !== 'dental_offer') return null;
  const over = (await offers.over(tx, [row.id])).has(row.id);
  return over ? { ...NO_MARK, kind: 'over' } : null;
}
