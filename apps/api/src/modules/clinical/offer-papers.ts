// The paper of a dental plan's offer on the routes of A-08 (spec B-02a, Permissions; slice B-02-02): it
// holds prices, so who opens or prints it needs `billing.view` beside the key of any other paper, or
// `dental.plans.view`, which opens it without the notes. It is neither cancelled nor replaced; once it no
// longer stands, what is read and printed of it says so.
import type { PageData } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { cancelledMark } from './document-paper.ts';
import type { DocumentRow } from './documents-store.ts';
import type { OffersPort } from './offers-port.ts';
import type { ClinicalWho } from './visit-access.ts';

/** Whether the member opens the offers of `branchId` as such, whatever else they read. */
export const opensOffers = (who: ClinicalWho, branchId: string): boolean =>
  who.permissions.holdsIn(who.principal, 'dental.plans.view', branchId);

/** Whether a member who reads or prints papers there may see this one too. */
export const seesPaper = (
  who: ClinicalWho,
  { kind, branchId }: Pick<DocumentRow, 'kind' | 'branchId'>,
): boolean =>
  kind !== 'dental_offer' ||
  opensOffers(who, branchId) ||
  who.permissions.holdsIn(who.principal, 'billing.view', branchId);

/** «ملغاة», or «انتهى هذا العرض» for an offer that no longer stands; null while the paper does. */
export async function endedMark(
  tx: Tx,
  offers: OffersPort,
  row: DocumentRow,
): Promise<PageData['mark']> {
  const cancelled = cancelledMark(row);
  if (cancelled || row.kind !== 'dental_offer') return cancelled;
  const over = (await offers.over(tx, [row.id])).has(row.id);
  return over ? { kind: 'over', printedAt: null, cancelledAt: null } : null;
}
