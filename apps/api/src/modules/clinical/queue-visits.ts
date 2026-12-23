// The queue card's visit (the screen contract's change 1 of A-05: `QueueEntry.visit`; slice
// A-07-02): the visit of each appointment, its state and whether vitals were taken (A-07-03),
// for a member who reads notes or records vitals in the branch; null: no visit to show.
import type { QueueEntryVisit } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type ClinicalWho, mayRead, mayTakeVitals } from './visit-access.ts';
import { visitsByAppointment } from './visit-store.ts';
import { visitsWithVitals } from './vitals-store.ts';

/** Null when the member sees no visit on the branch's cards. */
export async function appointmentVisits(
  tx: Tx,
  who: ClinicalWho,
  branchId: string,
  appointmentIds: readonly string[],
): Promise<Map<string, QueueEntryVisit> | null> {
  if (!mayTakeVitals(who, branchId) && !mayRead(who, branchId)) return null;
  const visits = await visitsByAppointment(tx, appointmentIds);
  const measured = await visitsWithVitals(
    tx,
    [...visits.values()].map((v) => v.id),
  );
  return new Map([...visits].map(([id, v]) => [id, { ...v, hasVitals: measured.has(v.id) }]));
}
