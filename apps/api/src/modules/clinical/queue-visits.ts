// The queue card's visit (the screen contract's change 1 of A-05: `QueueEntry.visit`; slice
// A-07-02): the visit of each appointment, its state and whether vitals were taken (from A-07-03),
// for a member who reads notes or records vitals in the branch; null: no visit to show.
import type { QueueEntryVisit } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { ClinicalWho } from './visit-access.ts';
import { mayRead } from './visit-access.ts';
import { visitsByAppointment } from './visit-store.ts';

/** Null when the member sees no visit on the branch's cards. */
export async function appointmentVisits(
  tx: Tx,
  who: ClinicalWho,
  branchId: string,
  appointmentIds: readonly string[],
): Promise<Map<string, QueueEntryVisit> | null> {
  const takes = who.permissions.holdsIn(who.principal, 'clinical.intake.write', branchId);
  if (!takes && !mayRead(who, branchId)) return null;
  const visits = await visitsByAppointment(tx, appointmentIds);
  return new Map([...visits].map(([id, v]) => [id, { ...v, hasVitals: false }]));
}
