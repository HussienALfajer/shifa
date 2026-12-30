// The clinic's own texts of consents (spec B-02c criteria 1 to 3; slice B-02-09): rows that are only
// added to, a version or its archiving. Read and written in the transaction TenantDb opened.
import type { ConsentKind, ConsentWords } from '@shifa/contracts';
import { ConsentParts } from '@shifa/contracts';
import { consentText, type Tx } from '@shifa/db';
import { desc, eq, sql } from 'drizzle-orm';

export type ConsentTextRow = typeof consentText.$inferSelect;

/** Every row, the newest first in each kind. */
export const consentTextRows = (tx: Tx): Promise<ConsentTextRow[]> =>
  tx.select().from(consentText).orderBy(consentText.kind, desc(consentText.seq));

/** The words of a row that is a version; null: it is an archiving. */
export function wordsOfText({
  version,
  title,
  parts,
  statement,
}: ConsentTextRow): ConsentWords | null {
  if (version === null || title === null || statement === null) return null;
  return {
    ...{ source: 'clinic', version: String(version), title, statement },
    parts: ConsentParts.parse(parts),
  };
}

/** The newest row of a kind, held against another that writes the next one. */
export async function holdLastText(
  tx: Tx,
  tenantId: string,
  kind: ConsentKind,
): Promise<{ last: ConsentTextRow | undefined; versions: number }> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${tenantId}), hashtext(${`consent_text:${kind}`}))`,
  );
  const rows = await tx
    .select()
    .from(consentText)
    .where(eq(consentText.kind, kind))
    .orderBy(desc(consentText.seq));
  return { last: rows[0], versions: rows.find((r) => r.version !== null)?.version ?? 0 };
}

export async function insertText(
  tx: Tx,
  row: typeof consentText.$inferInsert,
): Promise<ConsentTextRow> {
  const [made] = await tx.insert(consentText).values(row).returning();
  if (!made) throw new Error('a text not written');
  return made;
}
