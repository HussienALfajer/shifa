// The dental details of a service as they are saved (spec B-02a criterion 1; slice B-02-02): whole,
// with the ready key it was picked by, which no one changes. Written only where the clinic has
// `pack.dental`; sent as they stand they are no change, so the form saves a price without it.
import type { ServiceDentalInput } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { featureOn } from '../entitlements/index.ts';
import { dentalOf, type ServiceRow } from './services-store.ts';

export const DENTAL_PACK = 'pack.dental';

/** What the row holds after the save: its own object when nothing of it changed. */
export async function dentalSet(
  tx: Tx,
  scope: RequestScope,
  row: ServiceRow,
  input: ServiceDentalInput | undefined,
  now: Date,
): Promise<ServiceRow['dental']> {
  if (input === undefined) return row.dental;
  const held = dentalOf(row);
  const { readyKey = null, ...rest } = held ?? {};
  // Both were read by the contract, so in one order of keys.
  if (held !== null && JSON.stringify(rest) === JSON.stringify(input)) return row.dental;
  if (!(await featureOn(tx, scope.tenantId, DENTAL_PACK, now))) {
    throw new ApiError(403, 'feature_unavailable');
  }
  return { readyKey, ...input };
}
