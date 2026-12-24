// What an export would weigh (spec A-12 criterion 60): an expectation, not a promise. The files weigh
// what they weigh; a row is taken at what rows weigh in the archive on average, its line in the CSV
// and in the books together, after packing.
import type { ClinicExportEstimate, ClinicExportSize } from '@shifa/contracts';
import { storedFile, type Tx } from '@shifa/db';
import { and, inArray, isNotNull, sql } from 'drizzle-orm';
import { EXPORT_PIECE } from '../files/index.ts';
import { planFor } from './archive.ts';
import { purposesOf } from './file-list.ts';

const ROW_BYTES = 90;
/** The dictionary, the empty tables' headings and «اقرأني». */
const BASE_BYTES = 250_000;
/** A larger table is taken at this many rows: counting it all would make the page wait. */
const MOST_ROWS = 200_000;

const sizeOf = (bytes: number): ClinicExportSize => ({
  bytes,
  parts: Math.max(1, Math.ceil(bytes / (EXPORT_PIECE.bytes * EXPORT_PIECE.perPart))),
});

export async function sizesOf(
  tx: Tx,
  clinical: boolean,
): Promise<{ hasFiles: boolean; estimate: ClinicExportEstimate }> {
  // Whose rows: RLS says it, and the tables without a clinic of their own are small.
  const counts = planFor(clinical)
    .tables.filter((t) => t.tenant)
    .map(
      (t) => sql`(select count(*) from (select 1 from ${sql.identifier(t.name)}
                    where tenant_id = current_tenant_id() limit ${MOST_ROWS}) c)`,
    );
  const { rows } = await tx.execute<{ n: string }>(
    sql`select (${sql.join(counts, sql` + `)})::text as n`,
  );
  const [files] = await tx
    .select({
      n: sql<string>`count(*)::text`,
      bytes: sql<string>`coalesce(sum(${storedFile.size}), 0)::text`,
    })
    .from(storedFile)
    .where(
      and(inArray(storedFile.purpose, [...purposesOf(clinical)]), isNotNull(storedFile.claimedAt)),
    );
  const without = BASE_BYTES + Number(rows[0]?.n ?? 0) * ROW_BYTES;
  return {
    hasFiles: Number(files?.n ?? 0) > 0,
    estimate: {
      withFiles: sizeOf(without + Number(files?.bytes ?? 0)),
      withoutFiles: sizeOf(without),
    },
  };
}
