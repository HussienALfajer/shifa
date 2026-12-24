// The page of a prescription (spec A-08 criteria 9, 24, 28–30; slice A-08-03): everything it prints,
// put together once from the draft, the chart, the clinic's print settings and the doctor's own
// profile. The preview shows it and the issue freezes it; from then on nothing is read again.
import type { DiagnosisListItem, Frozen, PrescriptionLine, SigningChoice } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import type { StoredFiles } from '../files/index.ts';
import { layoutNow, letterheadOf, type Signer, signerOf } from '../print/index.ts';
import { appointmentBranch, todayIn } from '../scheduling/index.ts';
import { headOf } from './age.ts';
import { diagnosesOf, diagnosisView } from './diagnoses-store.ts';
import type { DiagnosisLists } from './diagnosis-list.ts';
import type { PrescriptionRow } from './prescription-store.ts';
import type { ClinicalWho, ReadableVisit } from './visit-access.ts';

/** The print template a prescription is issued under (`@shifa/print-templates`, A-08-04). */
export const PRESCRIPTION_PAGE = { url: 'shifa:print/prescription', version: 1 } as const;

const SIDES = { right: 'يمين', left: 'يسار', both: 'الجهتان' } as const;

/** «التهاب أذن وسطى (يمين، مبدئي)»: a diagnosis never prints as surer than the doctor said. */
function printed(diagnosis: {
  list: DiagnosisListItem | null;
  text: string | null;
  laterality: keyof typeof SIDES | null;
  certainty: 'confirmed' | 'provisional';
}): string {
  const { list, text, laterality, certainty } = diagnosis;
  const more = [
    laterality === null ? null : SIDES[laterality],
    certainty === 'provisional' ? 'مبدئي' : null,
  ].filter((m) => m !== null);
  const name = list?.nameAr ?? text ?? '';
  return more.length === 0 ? name : `${name} (${more.join('، ')})`;
}

export interface PageDeps {
  readonly clock: Clock;
  readonly lists: DiagnosisLists;
  readonly files: StoredFiles;
}

export interface Page {
  readonly frozen: Frozen;
  readonly signer: Signer;
  /** The visit's diagnoses as they are printed when ticked. */
  readonly diagnoses: string[];
}

export async function prescriptionPage(
  tx: Tx,
  { clock, lists, files }: PageDeps,
  who: ClinicalWho,
  { row: visit, chart }: ReadableVisit,
  { advice }: Pick<PrescriptionRow, 'advice'>,
  lines: readonly PrescriptionLine[],
  { signing, diagnosis }: { signing: SigningChoice; diagnosis: boolean },
): Promise<Page> {
  const signer = await signerOf(tx, visit.doctorMemberId);
  if (signing === 'image' && signer.signature === null) {
    throw new RequestValidationError([
      { path: 'body.signing', code: 'custom', reason: 'no_signature_image' },
    ]);
  }
  const branch = await appointmentBranch(tx, visit.branchId);
  if (!branch) throw new Error('a visit without its branch');
  const today = todayIn(branch.timeZone, clock);
  const patient = headOf(chart, today);
  const diagnoses = (await diagnosesOf(tx, visit.id)).map((d) => printed(diagnosisView(lists, d)));
  const place = { tenantId: who.scope.tenantId, branchId: visit.branchId };
  return {
    frozen: {
      kind: 'prescription',
      clinic: await letterheadOf(tx, place, files),
      doctor: signer.printed,
      patient: {
        name: patient.displayName,
        age: patient.age,
        sex: patient.sex,
        fileNumber: patient.fileNumber,
      },
      content: {
        // Not the check or its reasons: they are the clinic's, not the paper's (criterion 24).
        lines: lines.map(({ drug, freeText, dose, quantity, note, instruction }) => ({
          drug,
          freeText,
          dose,
          quantity,
          note,
          instruction,
        })),
        advice,
      },
      diagnosis: diagnosis && diagnoses.length > 0 ? diagnoses.join('، ') : null,
      customFields: [],
      signing,
      stamped: signing === 'image' && signer.stamp !== null,
      issuedOn: today,
      ...(await layoutNow(tx, 'prescription')),
      template: { ...PRESCRIPTION_PAGE },
    },
    signer,
    diagnoses,
  };
}
