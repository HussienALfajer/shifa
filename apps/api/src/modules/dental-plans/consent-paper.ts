// The paper of a consent (spec B-02c criteria 8, 9; slice B-02-09): what it names, its text as it was
// frozen when it was started, and how it was signed, under the letterhead of its branch and the name of
// its dentist. Issued as a numbered document of A-08 whose content and hash never change; the
// patient's signature is on this one alone.
import type { ConsentPaper, Frozen } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { Clock } from '../../platform/clock.ts';
import {
  auditVisit,
  findDocument,
  numberOf,
  paperFrame,
  writeDocument,
} from '../clinical/index.ts';
import type { StoredFiles } from '../files/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import type { Signer } from '../print/index.ts';
import { signal } from '../realtime/index.ts';
import type { ConsentRow, KeptConsent } from './consent-store.ts';
import { treatmentsIn, wordsIn } from './consent-views.ts';
import type { ConsentWriting } from './consent-writes.ts';

/** The print template a consent is issued under. */
const CONSENT_PAGE = { url: 'shifa:print/dental-consent', version: 1 } as const;

export type HowSigned = Omit<ConsentPaper, 'kind' | 'text' | 'items' | 'line'>;
/** Printed with empty lines, to be signed by hand. */
export const BLANK: HowSigned = {
  ...{ how: 'blank', signedBy: null, signedAt: null, signedOn: null },
  ...{ presentName: null, reason: null },
};

export async function consentFrozen(
  tx: Tx,
  deps: { clock: Clock; files: StoredFiles },
  { kept, chart }: { kept: KeptConsent; chart: ClinicalChart },
  how: HowSigned,
): Promise<{ frozen: Frozen; signer: Signer }> {
  const { row } = kept;
  const { tenantId, branchId, dentistMemberId: doctorMemberId } = row;
  const { signer, frame } = await paperFrame(
    tx,
    deps,
    { tenantId, branchId, doctorMemberId, chart },
    // Never the dentist's own signature as a picture: they did not sign this paper.
    { kind: 'report', signing: 'hand' },
  );
  const { kind, line } = row;
  const consent = { ...{ kind, line, text: wordsIn(row), items: treatmentsIn(kept) }, ...how };
  return {
    signer,
    frozen: {
      kind: 'dental_consent',
      ...frame,
      content: { lines: [], advice: null },
      ...{ report: null, mouth: null, offer: null, consent, diagnosis: null, customFields: [] },
      template: { ...CONSENT_PAGE },
    },
  };
}

/** The numbered document, and the PDF it is owed. */
export async function issueConsent(
  { tx, who, at, requestId, chart, kept }: Omit<ConsentWriting, 'member' | 'me' | 'today'>,
  deps: { clock: Clock; files: StoredFiles },
  how: HowSigned,
  signedWith: string | null,
): Promise<{ documentId: string; number: string }> {
  const { tenantId, userId } = who.scope;
  const { branchId, dentistMemberId: doctorMemberId }: ConsentRow = kept.row;
  const { frozen, signer } = await consentFrozen(tx, deps, { kept, chart }, how);
  const actor = { tenantId, userId, requestId, at };
  const documentId = await writeDocument(
    tx,
    actor,
    { frozen, signer, signedWith },
    { patientId: chart.id, visitId: null, branchId, doctorMemberId, replacesDocumentId: null },
  );
  const document = await findDocument(tx, documentId);
  if (!document) throw new Error('a consent issued and not found');
  await auditVisit(tx, actor, 'clinical.document_issued', documentId, {
    ...{ patientId: chart.id, visitId: null, kind: frozen.kind },
    ...{ signing: frozen.signing, layoutVersion: frozen.layoutVersion },
  });
  await signal(tx, tenantId, branchId, { kind: 'clinical.documents', branchId });
  return { documentId, number: numberOf(document) };
}
