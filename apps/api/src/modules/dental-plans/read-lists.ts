// Lists of several patients at reception, whose page asks for them again by itself (B-02-04, B-02-07):
// whose rows the member sees, and the read log of them.
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { clinicRoles } from '../appointments/index.ts';
import type { ClinicalWho } from '../clinical/index.ts';
import { chartVisibility, notReadToday } from '../patients/index.ts';

export const visibleTo = async (tx: Tx, { scope, principal }: ClinicalWho) =>
  (await chartVisibility(tx, scope, clinicRoles(principal))).visible;

/** The charts whose row of this list the member has not written today. */
export const unwritten = (
  tx: Tx,
  who: ClinicalWho,
  chartIds: readonly string[],
  list: { readonly clock: Clock; readonly part: 'plan_answers' | 'reviews' },
): Promise<string[]> => notReadToday(tx, who, chartIds, { ...list, event: 'dental.chart_viewed' });
