// The tooth card's diagnoses as clinics use them (spec B-01a criterion 17; slice B-01-03): the live
// version of the platform's list, and what an item of any version clinics were given says.
import type { DentalDiagnosisList } from '@shifa/clinical-templates';
import type { ToothCommand, DentalDiagnosisList as View } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { listState, versionsGiven } from '../clinical-lists/index.ts';
import type { PickedDiagnosis } from './teeth-commands.ts';

/** Injection token of the published versions, oldest first (production's by default). */
export const DENTAL_DIAGNOSIS_LISTS = Symbol('DENTAL_DIAGNOSIS_LISTS');
export type DentalDiagnosisLists = readonly DentalDiagnosisList[];

/** The version clinics see now; null while the list is hidden or was never enabled. */
export async function liveDentalDiagnoses(
  tx: Tx,
  lists: DentalDiagnosisLists,
): Promise<View | null> {
  const { live, hidden } = await listState(tx, 'dental_diagnoses');
  const list = hidden ? undefined : lists.find((l) => l.version === live);
  if (!list) return null;
  const items = list.items.map(({ id, kind, nameAr, nameEn }) => ({
    code: id,
    kind,
    nameAr,
    nameEn,
  }));
  return { version: list.version, items };
}

/**
 * What the item a command picked says. A version hidden or replaced since is still taken, for what
 * was picked without a connection; one no clinic was ever given is not.
 */
export async function pickedDiagnoses(
  tx: Tx,
  lists: DentalDiagnosisLists,
  commands: readonly ToothCommand[],
): Promise<(command: ToothCommand) => PickedDiagnosis | null> {
  if (commands.every((c) => c.diagnosisCode === undefined)) return () => null;
  const given = await versionsGiven(tx, 'dental_diagnoses');
  return ({ diagnosisCode, listVersion }) => {
    const list = lists.find((l) => l.version === listVersion && given.has(l.version));
    const item = list?.items.find((i) => i.id === diagnosisCode);
    return item ? { kind: item.kind, text: item.nameAr } : null;
  };
}
