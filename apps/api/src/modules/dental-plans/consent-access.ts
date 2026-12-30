// Who does what with a consent (spec B-02c, Permissions; slice B-02-09). Reading is of who reads the
// chart. A dentist of its branch starts one, signs it with the patient, and records a refusal or a
// withdrawal; its own dentist alone cancels it. A dentist's assistant hands the device over, prints it
// and attaches the signed paper, of a consent a dentist started. Printing asks A-08's key too. Reception has nothing here, and a
// support session writes nothing.
import { NotFoundException } from '@nestjs/common';
import type { ConsentAction } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type ClinicalWho,
  mayPrintIn,
  mayRead,
  mayWrite,
  writableRecord,
} from '../clinical/index.ts';
import { type ClinicalChart, holdChart, holdMouth } from '../patients/index.ts';
import { type ConsentRow, findConsent, lockConsent } from './consent-store.ts';
import type { PlanMember } from './plan-access.ts';

const isDentistIn = ({ who, dentist }: PlanMember, branchId: string): boolean =>
  dentist !== null && mayRead(who, branchId) && mayWrite(who, branchId);
export const startsConsentsIn = (member: PlanMember, branchId: string): boolean =>
  member.pack && isDentistIn(member, branchId);
const assistsIn = ({ who }: PlanMember, branchId: string): boolean =>
  who.principal.support === undefined &&
  mayRead(who, branchId) &&
  who.permissions.holdsIn(who.principal, 'dental.chart.assist', branchId);

const WAITING: readonly ConsentAction[] = [
  'hand_over',
  'print',
  'attach_paper',
  'refuse',
  'cancel',
];
const BY_STATE: Readonly<Record<ConsentRow['state'], readonly ConsentAction[]>> = {
  draft: WAITING,
  with_patient: WAITING,
  signed: ['withdraw', 'cancel'],
  on_paper: ['withdraw', 'cancel'],
  refused: ['cancel'],
  withdrawn: ['cancel'],
  cancelled: [],
};
/** Of a text that is not here nothing is read on a screen or printed. */
const WITH_TEXT: readonly ConsentAction[] = ['hand_over', 'print'];

/** What a consent in this state takes, whoever asks. */
export const takes = ({ state, words }: ConsentRow, action: ConsentAction): boolean =>
  BY_STATE[state].includes(action) && (words !== null || !WITH_TEXT.includes(action));

/** Whether the member may, whatever its state. */
export function mayOn(member: PlanMember, row: ConsentRow, action: ConsentAction): boolean {
  const { me, pack } = member;
  if (!pack || me === null) return false;
  const { branchId } = row;
  if (action === 'cancel') return isDentistIn(member, branchId) && row.dentistMemberId === me;
  if (action === 'refuse' || action === 'withdraw') return isDentistIn(member, branchId);
  if (!isDentistIn(member, branchId) && !assistsIn(member, branchId)) return false;
  // As every paper of A-08: its own dentist, or who holds the sensitive key.
  return action !== 'print' || row.dentistMemberId === me || mayPrintIn(member.who, branchId);
}
export const allowedOnConsent = (
  member: PlanMember,
  chart: ClinicalChart,
  row: ConsentRow,
): ConsentAction[] =>
  chart.state === 'active'
    ? BY_STATE[row.state].filter((a) => takes(row, a) && mayOn(member, row, a))
    : [];

export interface HeldConsent {
  readonly row: ConsentRow;
  readonly chart: ClinicalChart;
}
/** The chart, its mouth, then the consent: a merge that was faster took it along, so again. */
export async function holdConsent(tx: Tx, id: string): Promise<ConsentRow> {
  let row = await findConsent(tx, id);
  for (let hop = 0; row && hop < 5; hop += 1) {
    const { patientId } = row;
    await holdChart(tx, patientId);
    row = await findConsent(tx, id);
    if (row?.patientId !== patientId) continue;
    await holdMouth(tx, patientId);
    await lockConsent(tx, id);
    const held = await findConsent(tx, id);
    if (!held) break;
    return held;
  }
  throw new NotFoundException();
}
/** A consent of a chart the member may see and that takes writes, held until the transaction ends. */
export async function consentToWrite(tx: Tx, who: ClinicalWho, id: string): Promise<HeldConsent> {
  const row = await holdConsent(tx, id);
  return { row, chart: await writableRecord(tx, who, row.patientId) };
}
