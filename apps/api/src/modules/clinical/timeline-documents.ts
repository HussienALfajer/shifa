// Issued documents in a chart's timeline (spec A-08 criterion 34; slice A-08-04), shown as its visits
// are: in the branches where the member reads the clinical record.
import { DocumentKind, type TimelineDoctor } from '@shifa/contracts';
import { clinicalDocument, membership, type Tx } from '@shifa/db';
import { and, desc, eq, inArray, lt, or } from 'drizzle-orm';
import type { DocumentRow } from './documents-store.ts';
import type { Cursor } from './timeline.ts';
import { type ClinicalWho, mayRead } from './visit-access.ts';

const { patientId, branchId, doctorMemberId, kind, issuedAt, id } = clinicalDocument;

/** The branches of the chart's documents where the member reads them. */
export async function documentBranches(
  tx: Tx,
  who: ClinicalWho,
  chartId: string,
): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ branchId })
    .from(clinicalDocument)
    .where(eq(patientId, chartId));
  return rows.map((r) => r.branchId).filter((b) => mayRead(who, b));
}

/** The kinds each filter shows; none for the filters of other rows. */
export const KINDS_SHOWN: Readonly<Record<string, readonly DocumentKind[] | undefined>> = {
  all: DocumentKind.options,
  prescriptions: ['prescription'],
  reports: ['sick_leave', 'medical_report', 'referral'],
};

export interface DocumentFilter {
  readonly kinds: readonly DocumentKind[];
  readonly doctorId: string | undefined;
  readonly before: Cursor | undefined;
  readonly limit: number;
}

/** Newest first. */
export async function chartDocuments(
  tx: Tx,
  chartId: string,
  branches: readonly string[],
  { kinds, doctorId, before, limit }: DocumentFilter,
): Promise<DocumentRow[]> {
  if (branches.length === 0 || kinds.length === 0) return [];
  return tx
    .select()
    .from(clinicalDocument)
    .where(
      and(
        eq(patientId, chartId),
        inArray(branchId, [...branches]),
        inArray(kind, [...kinds]),
        doctorId === undefined ? undefined : eq(doctorMemberId, doctorId),
        before && or(lt(issuedAt, before.at), and(eq(issuedAt, before.at), lt(id, before.id))),
      ),
    )
    .orderBy(desc(issuedAt), desc(id))
    .limit(limit);
}

/** The doctors of `visits` and of the chart's documents in `branches`, and `others`, by name. */
export async function withDocumentDoctors(
  tx: Tx,
  chartId: string,
  branches: readonly string[],
  { visits, others }: { visits: readonly TimelineDoctor[]; others: readonly string[] },
): Promise<TimelineDoctor[]> {
  if (branches.length === 0 && others.length === 0) return [...visits];
  const written = tx
    .select({ id: doctorMemberId })
    .from(clinicalDocument)
    .where(and(eq(patientId, chartId), inArray(branchId, [...branches])));
  const doctors = await tx
    .select({ memberId: membership.id, name: membership.displayName })
    .from(membership)
    .where(or(inArray(membership.id, written), inArray(membership.id, [...others])));
  const more = doctors.filter((d) => !visits.some((v) => v.memberId === d.memberId));
  if (more.length === 0) return [...visits];
  const collator = new Intl.Collator('ar');
  return [...visits, ...more].sort((a, b) => collator.compare(a.name, b.name));
}
