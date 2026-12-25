// «هل ترى العيادة معلوماتك الصحية؟» (spec A-11b criterion 27; slice A-11b-04): asked once per person and
// clinic, at the first booking after somebody answered the health questions, and followed in the
// transaction of the booking.
import type { Tx } from '@shifa/db';
import { sharingsOf, type ToldByPatient } from '../clinical/index.ts';
import type { PatientAccounts } from '../patient-account/index.ts';
import type { LinkActor } from '../patients/index.ts';
import type { Booker } from './booked-chart.ts';

type Who = Pick<Booker, 'accountId' | 'person'>;

const answersOf = async (accounts: PatientAccounts, { accountId, person }: Who) =>
  person.known ? accounts.health(accountId, person.id) : null;

export async function asksHealth(tx: Tx, accounts: PatientAccounts, who: Who): Promise<boolean> {
  if ((await answersOf(accounts, who)) === null) return false;
  return !(await sharingsOf(tx, who.accountId)).has(who.person.id);
}

/** `share` undefined: they were not asked. */
export async function tellHealth(
  tx: Tx,
  { accounts, told }: { accounts: PatientAccounts; told: ToldByPatient },
  actor: LinkActor,
  of: { who: Who; patientId: string; share: boolean | undefined },
): Promise<void> {
  const { who, patientId, share } = of;
  if (share === undefined) return;
  const answers = await answersOf(accounts, who);
  if (answers === null) return;
  const to = { accountId: who.accountId, personId: who.person.id, patientId };
  await (share ? told.tell(tx, actor, { ...to, answers }) : told.decline(tx, actor, to));
}
