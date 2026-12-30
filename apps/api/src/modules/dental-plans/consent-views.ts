// A consent as a member reads it (the B-02 screen contract's `Consent`; slice B-02-09): what was
// frozen, how it stands, until when it covers, and what the member may do with it.
import { type Consent, type ConsentBrief, ConsentWords, type ToothConsent } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { consentUntil } from '@shifa/dental-plans';
import { memberNames } from '../billing/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { allowedOnConsent } from './consent-access.ts';
import { givenOf } from './consent-standing.ts';
import type { ConsentRow, KeptConsent } from './consent-store.ts';
import type { PlanMember } from './plan-access.ts';

export const wordsIn = ({ words }: ConsentRow): ConsentWords | null =>
  words === null ? null : ConsentWords.parse(words);

export const treatmentsIn = ({ items }: Pick<KeptConsent, 'items'>): Consent['items'] =>
  items.map(({ name, teeth, area }) => ({ name, teeth: [...teeth], area }));

/** The day its state came with; null while it waits. */
const dayOf = ({ state, signedOn, saidOn, cancelledOn }: ConsentRow): string | null => {
  if (state === 'cancelled') return cancelledOn;
  if (state === 'refused' || state === 'withdrawn') return saidOn;
  return signedOn;
};
export const briefOf = (row: ConsentRow): ConsentBrief => ({
  ...{ id: row.id, kind: row.kind, state: row.state, on: dayOf(row) },
});
export const toothConsentOf = ({ row, items, number }: KeptConsent): ToothConsent => ({
  ...briefOf(row),
  number,
  teeth: [...new Set(items.flatMap((i) => i.teeth))],
  recordIds: [...new Set(items.flatMap((i) => i.recordIds))],
});

export const signerIn = ({
  signerName: name,
  signerRelation: relation,
  signerReason: whyNotPatient,
}: ConsentRow): Consent['signedBy'] => (name === null ? null : { name, relation, whyNotPatient });

export async function consentViews(
  tx: Tx,
  member: PlanMember,
  chart: ClinicalChart,
  kept: readonly KeptConsent[],
): Promise<Consent[]> {
  const names = await memberNames(
    tx,
    kept.flatMap(({ row }) => [
      row.dentistMemberId,
      ...(row.presentMemberId ? [row.presentMemberId] : []),
    ]),
  );
  return kept.map((consent) => {
    const { row, number } = consent;
    const given = givenOf(consent, chart);
    const isSigned = row.signedAt !== null;
    const { state, presentMemberId } = row;
    return {
      ...briefOf(row),
      ...{ version: row.version, patientId: row.patientId, number, items: treatmentsIn(consent) },
      ...{ text: wordsIn(row), line: row.line, startedAt: row.createdAt.toISOString() },
      signedBy: signerIn(row),
      signedAt: row.photoId === null ? (row.signedAt?.toISOString() ?? null) : null,
      signedOn: row.signedOn,
      validUntil: given?.state === 'signed' ? consentUntil(given) : null,
      dentistName: names.get(row.dentistMemberId) ?? '',
      presentName: isSigned && presentMemberId ? (names.get(presentMemberId) ?? null) : null,
      ...{ documentId: row.documentId, photoId: consent.unseen ? null : row.photoId },
      reason: state === 'cancelled' ? row.cancelReason : row.saidReason,
      allowed: allowedOnConsent(member, chart, row),
    };
  });
}
export async function consentOne(
  tx: Tx,
  member: PlanMember,
  chart: ClinicalChart,
  kept: KeptConsent,
): Promise<Consent> {
  const [view] = await consentViews(tx, member, chart, [kept]);
  if (!view) throw new Error('a consent without its view');
  return view;
}
