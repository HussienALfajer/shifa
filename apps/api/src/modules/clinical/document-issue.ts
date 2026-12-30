// The paper of any kind at the moment it is issued (spec A-08 criteria 9, 21, 22, 28–30; slices
// A-08-03, A-08-05): what every document freezes beside its own content, and its numbered row with
// the PDF owed to it. In the transaction of the draft that is closed on it.
import { randomUUID } from 'node:crypto';
import type { Frozen, SigningChoice } from '@shifa/contracts';
import type { PrintKindName, Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import type { StoredFiles } from '../files/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { layoutNow, letterheadOf, type Signer, signerOf } from '../print/index.ts';
import { appointmentBranch, todayIn } from '../scheduling/index.ts';
import { headOf } from './age.ts';
import { owePdf } from './document-copies-store.ts';
import { insertDocument, nextSequence } from './documents-store.ts';

/** Whose paper it is. */
export interface PaperOf {
  readonly tenantId: string;
  readonly branchId: string;
  readonly doctorMemberId: string;
  readonly chart: ClinicalChart;
}

/** What the paper says beside its content. `signing` undefined: the doctor's own default. */
export async function paperFrame(
  tx: Tx,
  { clock, files }: { clock: Clock; files: StoredFiles },
  { tenantId, branchId, doctorMemberId, chart }: PaperOf,
  { kind, signing: chosen }: { kind: PrintKindName; signing?: SigningChoice | undefined },
) {
  const signer = await signerOf(tx, doctorMemberId);
  const signing = chosen ?? signer.signing;
  if (signing === 'image' && signer.signature === null) {
    throw new RequestValidationError([
      { path: 'body.signing', code: 'custom', reason: 'no_signature_image' },
    ]);
  }
  const branch = await appointmentBranch(tx, branchId);
  if (!branch) throw new Error('a document without its branch');
  const issuedOn = todayIn(branch.timeZone, clock);
  const patient = headOf(chart, issuedOn);
  return {
    signer,
    frame: {
      clinic: await letterheadOf(tx, { tenantId, branchId }, files),
      doctor: signer.printed,
      patient: {
        name: patient.displayName,
        age: patient.age,
        sex: patient.sex,
        fileNumber: patient.fileNumber,
      },
      signing,
      stamped: signing === 'image' && signer.stamp !== null,
      issuedOn,
      ...(await layoutNow(tx, kind)),
    },
  };
}

/** The numbered document with its frozen content, and the PDF it is owed; answers its id. */
export async function writeDocument(
  tx: Tx,
  { tenantId, userId, at }: { tenantId: string; userId: string; at: Date },
  {
    frozen,
    signer,
    signedWith = null,
  }: {
    frozen: Frozen;
    signer: Signer;
    /** The patient's own signature, drawn for this document alone (B-02-09); never the doctor's. */
    signedWith?: string | null;
  },
  of: {
    patientId: string;
    visitId: string | null;
    branchId: string;
    doctorMemberId: string;
    replacesDocumentId: string | null;
  },
): Promise<string> {
  const id = randomUUID();
  const image = frozen.signing === 'image';
  const own = signedWith === null ? null : { fileId: signedWith, clean: false };
  const signature = own ?? (image ? signer.signature : null);
  const stamp = image ? signer.stamp : null;
  const year = Number(frozen.issuedOn.slice(0, 4));
  // Last of the locks: the clinic's other doctors wait for the number alone.
  const sequence = await nextSequence(tx, tenantId, frozen.kind, year);
  await insertDocument(tx, {
    tenantId,
    id,
    ...of,
    kind: frozen.kind,
    year,
    sequence,
    issuedAt: at,
    issuedBy: userId,
    content: { ...frozen },
    signing: frozen.signing,
    signatureFileId: signature?.fileId ?? null,
    signatureClean: signature?.clean ?? null,
    stampFileId: stamp?.fileId ?? null,
    stampClean: stamp?.clean ?? null,
    logoFileId: frozen.clinic.logo?.fileId ?? null,
  });
  await owePdf(tx, { tenantId, documentId: id, at });
  return id;
}
