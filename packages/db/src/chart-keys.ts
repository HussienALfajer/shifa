// The chart foreign keys (A-03-08; spec A-03 criterion 8): every foreign key of another table
// that refers to a chart (`patient (tenant_id, id)`). Each needs a merge step in the API; the
// API's start-up check compares this list, read from the catalog with no context set, with its
// registry and refuses to start on a key without a step. `patient`'s own key to the chart it was
// merged into is not one.
import { sql } from 'drizzle-orm';
import { type ShifaDb, withoutContext } from './client.ts';

export interface ChartForeignKey {
  /** The referring table. */
  table: string;
  /** The foreign key's name. */
  constraint: string;
}

export async function chartForeignKeys(db: ShifaDb): Promise<ChartForeignKey[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ table: string; constraint: string }>(
      sql`select c.conrelid::regclass::text as "table", c.conname as "constraint"
            from pg_constraint c
           where c.contype = 'f'
             and c.confrelid = 'public.patient'::regclass
             and c.conrelid <> 'public.patient'::regclass
           order by 2`,
    ),
  );
  return rows.map((r) => ({ table: r.table, constraint: r.constraint }));
}
