// «نفس الزيارة السابقة» (spec A-07 criterion 34; slice A-07-06): a section of the chart's last
// signed visit offered to the draft after it, and the mark a copied section keeps until its first
// edit. The source is only a visit the member may read (timeline.ts), and never the chief
// complaint: why the patient came is asked anew each visit.
import type { SectionCopiedFrom } from '@shifa/contracts';
import { membership, type Tx, visit } from '@shifa/db';
import { eq, inArray } from 'drizzle-orm';
import { chartVisitRows, readableBranches } from './timeline.ts';
import { type ClinicalWho, mayRead, type ReadableVisit } from './visit-access.ts';
import { findVisit, type SectionRow, sectionsOf, type VisitRow } from './visit-store.ts';

const NEVER_COPIED = 'chief_complaint';

/** The chart's last signed visit before `row`, of those the member may read. */
export async function previousSigned(
  tx: Tx,
  who: ClinicalWho,
  { row, chart }: ReadableVisit,
): Promise<VisitRow | undefined> {
  const branches = await readableBranches(tx, who, chart.id);
  const [last] = await chartVisitRows(tx, chart.id, branches, { signedBefore: row, limit: 1 });
  return last;
}

/** What a section says when it can be copied, else null. */
export function copyableText(
  sections: ReadonlyMap<string, Pick<SectionRow, 'text'>>,
  linkId: string,
): string | null {
  const text = sections.get(linkId)?.text ?? '';
  return linkId === NEVER_COPIED || text.trim() === '' ? null : text;
}

/** Whether `previous` has any section to copy. */
export async function hasCopyable(tx: Tx, previous: VisitRow | undefined): Promise<boolean> {
  if (!previous) return false;
  const sections = await sectionsOf(tx, previous.id);
  return [...sections.keys()].some((linkId) => copyableText(sections, linkId) !== null);
}

/** Whether `text` is, word for word, `linkId` of `sourceId`: an earlier signed visit of the chart. */
export async function isCopyOf(
  tx: Tx,
  who: ClinicalWho,
  { row, chart }: ReadableVisit,
  { linkId, text, sourceId }: { linkId: string; text: string; sourceId: string },
): Promise<boolean> {
  const source = await findVisit(tx, sourceId);
  if (
    source?.patientId !== chart.id ||
    source.state !== 'signed' ||
    source.id === row.id ||
    source.createdAt >= row.createdAt ||
    !(await readableBranches(tx, who, chart.id)).includes(source.branchId)
  ) {
    return false;
  }
  return copyableText(await sectionsOf(tx, source.id), linkId) === text;
}

/**
 * Each source visit as a section's mark names it; none for a visit in a branch the member does not
 * read, so the mark tells nobody of a visit the chart's timeline hides from them.
 */
export async function copiedMarks(
  tx: Tx,
  who: ClinicalWho,
  sourceIds: readonly (string | null | undefined)[],
): Promise<Map<string, SectionCopiedFrom>> {
  const ids = [...new Set(sourceIds.flatMap((id) => (id ? [id] : [])))];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({
      id: visit.id,
      branchId: visit.branchId,
      signedAt: visit.signedAt,
      doctorName: membership.displayName,
    })
    .from(visit)
    .innerJoin(membership, eq(membership.id, visit.doctorMemberId))
    .where(inArray(visit.id, ids));
  return new Map(
    rows.flatMap((r) =>
      r.signedAt && mayRead(who, r.branchId)
        ? [
            [
              r.id,
              { visitId: r.id, doctorName: r.doctorName, signedAt: r.signedAt.toISOString() },
            ] as const,
          ]
        : [],
    ),
  );
}
