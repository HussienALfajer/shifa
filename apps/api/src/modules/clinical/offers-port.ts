// Whether what an offer of a dental plan says still stands (B-02-02), asked when its paper is opened or
// printed: the paper itself is neither cancelled nor replaced. The module of the plans builds on this
// one, so it provides the port (a global provider) and this module never imports it.
import type { Tx } from '@shifa/db';

export const OFFERS_PORT = Symbol('OFFERS_PORT');

export interface OffersPort {
  /** Of these documents, the offers past their last day, followed by another, or of a stopped plan. */
  over(tx: Tx, documentIds: readonly string[]): Promise<ReadonlySet<string>>;
}
