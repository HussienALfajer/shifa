// What a verification says (spec A-11a criteria 1 to 5): pure. The standing is the platform's word
// (`none`, `verified`, `stopped`); a request in review or returned stands beside it, so a verified
// doctor whose change waits stays verified with the approved values (criterion 3).
import {
  MedicalSpecialty,
  PaperKind,
  type PaperState,
  VERIFICATION_RULES,
  type VerificationDetails,
  type VerificationPaper,
  type VerificationState,
  type VerificationStateKey,
} from '@shifa/contracts';
import {
  type Held,
  ofKind,
  type PaperRow,
  type ProfileRow,
  type VerificationRow,
} from './paper-store.ts';

const DAY = 86_400_000;
const iso = (at: Date | null | undefined) => at?.toISOString() ?? null;

export function stateOf(
  profile: Pick<ProfileRow, 'standing' | 'request'> | null,
): VerificationStateKey {
  if (!profile) return 'not_sent';
  if (profile.standing !== 'none') return profile.standing;
  return profile.request ?? 'not_sent';
}

export const sentDetails = (row: VerificationRow): VerificationDetails => ({
  name: row.sentName,
  specialty: row.sentSpecialty,
  licenceNumber: row.sentLicence,
  licenceEndsOn: row.sentLicenceEndsOn,
});

export function approvedDetails(
  row: VerificationRow | null,
  profile: ProfileRow | null,
): VerificationDetails | null {
  const specialty = MedicalSpecialty.safeParse(profile?.approvedSpecialty);
  if (!row || !profile?.approvedName || !specialty.success || row.approvedLicence === null) {
    return null;
  }
  return {
    name: profile.approvedName,
    specialty: specialty.data,
    licenceNumber: row.approvedLicence,
    licenceEndsOn: row.approvedLicenceEndsOn,
  };
}

/** A paper still usable in a request: its bytes are there. */
export const isKept = (paper: PaperRow) => paper.deletedAt === null;

/** The row that says where a kind stands: what was sent last first, then what is accepted. */
export function currentPaper(papers: readonly PaperRow[], kind: PaperKind): PaperRow | null {
  return (
    ofKind(papers, kind, 'ready').find(isKept) ??
    ofKind(papers, kind, 'in_review').find(isKept) ??
    ofKind(papers, kind, 'returned')[0] ??
    // Its bytes may be gone (the identity, 30 days after the approval): it stays accepted.
    ofKind(papers, kind, 'accepted')[0] ??
    null
  );
}

function paperView(papers: readonly PaperRow[], kind: PaperKind): VerificationPaper {
  const row = currentPaper(papers, kind);
  return {
    kind,
    state: (row?.state as PaperState | undefined) ?? 'missing',
    note: row?.state === 'returned' ? row.note : null,
    uploadedAt: iso(row?.uploadedAt),
  };
}

/** Days from `today` to `date`, both `YYYY-MM-DD`; negative once passed. */
export const daysTo = (date: string, today: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / DAY);

/** «توثيق حسابي» as the doctor reads it. */
export function verificationView(
  { verification, profile, papers }: Held,
  today: string,
): VerificationState {
  const state = stateOf(profile);
  const approved = approvedDetails(verification, profile);
  const request = state === 'stopped' ? null : (profile?.request ?? null);
  const left =
    state === 'verified' && approved?.licenceEndsOn ? daysTo(approved.licenceEndsOn, today) : null;
  return {
    state,
    submittedAt: iso(verification?.sentAt),
    verifiedAt: iso(profile?.verifiedAt),
    approved: state === 'verified' ? approved : null,
    pending:
      request && verification
        ? {
            state: request,
            sentAt: verification.sentAt.toISOString(),
            details: sentDetails(verification),
          }
        : null,
    papers: PaperKind.options.map((kind) => paperView(papers, kind)),
    reason: state === 'stopped' ? (verification?.stopReason ?? null) : null,
    licenceEndsIn: left !== null && left <= VERIFICATION_RULES.licenceNoticeDays ? left : null,
    version: verification?.version ?? 0,
    allowed: state === 'stopped' || request === 'in_review' ? [] : ['upload', 'send'],
  };
}
