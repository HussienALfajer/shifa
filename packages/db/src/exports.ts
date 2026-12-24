// What the clinic's full export takes (ADR-0062, A-12-04): the exported tables with their columns and
// links, from the classification and the Drizzle schema alone; and the two reads across clinics of
// what the API makes in the background, through SECURITY DEFINER functions of the A-12-04 policies.
import { sql } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { type ShifaDb, withoutContext } from './client.ts';
import { TABLE_CLASSIFICATION, type TableClass } from './schema/classification.ts';
import type { ExportDecision } from './schema/export-decision.ts';
import * as schema from './schema/index.ts';
import type { Tx } from './transaction.ts';

export interface ExportColumn {
  readonly name: string;
  /** As PostgreSQL names it, `[]` after an array's. */
  readonly type: string;
  readonly nullable: boolean;
  /** The table and column it names a row of, when the schema says so. */
  readonly link: { readonly table: string; readonly column: string } | null;
}

export interface ExportTable {
  readonly name: string;
  readonly clinical: boolean;
  readonly columns: readonly ExportColumn[];
  /** The columns its rows are read in order of. */
  readonly key: readonly string[];
  /** Has `tenant_id`, which every read of it names too. */
  readonly tenant: boolean;
  readonly where: string | null;
  readonly omitted: readonly { readonly name: string; readonly reason: string }[];
}

export interface LeftOutTable {
  readonly name: string;
  readonly reason: string;
}

const TENANT = 'tenant_id';
/** A column no archive holds unless its table's decision says that it is `plain`. */
export const SECRET_NAME =
  /(^|_)(hash|hashes|token|tokens|key|keys|secret|password|command_id|salt|hmac|digest|otp|nonce|credential|credentials|sealed)(_|$)/;

type Config = ReturnType<typeof getTableConfig>;
type Decided = TableClass & { readonly export: ExportDecision };

const configs = (): Map<string, Config> =>
  new Map(
    Object.values(schema).flatMap((value) => {
      if (!(value instanceof PgTable)) return [];
      const config = getTableConfig(value);
      return [[config.name, config] as const];
    }),
  );

const typeOf = (column: Config['columns'][number]) =>
  `${column.getSQLType()}${column.dimensions ? '[]' : ''}`;

/** The one column of `config` that a foreign key ties to `column` of another table. */
function linkOf(config: Config, column: string): ExportColumn['link'] {
  for (const key of config.foreignKeys) {
    const { columns, foreignColumns, foreignTable } = key.reference();
    const at = columns.findIndex((c) => c.name === column);
    const target = foreignColumns[at]?.name;
    // `area_id, city_id → area(id, city_id)`: the area; the city has a key of its own.
    if (at === -1 || target === undefined || target === TENANT || column === TENANT) continue;
    if (columns.length > 1 && target !== 'id' && foreignColumns.some((c) => c.name === 'id'))
      continue;
    return { table: getTableConfig(foreignTable).name, column: target };
  }
  return null;
}

function tableOf(
  name: string,
  config: Config,
  decision: Extract<ExportDecision, { exported: true }>,
) {
  const omit = decision.omit ?? {};
  const names = config.columns.map((c) => c.name);
  const primary =
    config.primaryKeys[0]?.columns.map((c) => c.name) ??
    config.columns.filter((c) => c.primary).map((c) => c.name);
  return {
    name,
    clinical: decision.clinical === true,
    columns: config.columns
      .filter((c) => c.name !== TENANT && !Object.hasOwn(omit, c.name))
      .map((c) => ({
        name: c.name,
        type: typeOf(c),
        nullable: !c.notNull && !primary.includes(c.name),
        link: linkOf(config, c.name),
      })),
    key: primary,
    tenant: names.includes(TENANT),
    where: decision.rows?.where ?? null,
    omitted: Object.entries(omit).map(([column, reason]) => ({ name: column, reason })),
  } satisfies ExportTable;
}

/** Every table with what the full export takes of it, by name. */
export function exportPlan(
  classification: Readonly<Record<string, Decided>> = TABLE_CLASSIFICATION,
): { tables: readonly ExportTable[]; leftOut: readonly LeftOutTable[] } {
  const known = configs();
  const tables: ExportTable[] = [];
  const leftOut: LeftOutTable[] = [];
  for (const name of Object.keys(classification).sort()) {
    const decision = classification[name]?.export;
    if (!decision) throw new Error(`${name}: no export decision`);
    if (!decision.exported) {
      leftOut.push({ name, reason: decision.reason });
      continue;
    }
    const config = known.get(name);
    if (!config) throw new Error(`${name}: not in the schema`);
    tables.push(tableOf(name, config, decision));
  }
  return { tables, leftOut };
}

/** Up to `batch` clinics with a report file or a full export due at `at`, by id. */
export async function clinicsWithFilesDue(db: ShifaDb, at: Date, batch: number): Promise<string[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ tenant_id: string }>(
      sql`select tenant_id::text as tenant_id
            from made_files_due(${at.toISOString()}::timestamptz, ${batch}::integer)`,
    ),
  );
  return rows.map((r) => r.tenant_id);
}

/** How many full exports, of any clinic, run or wait before this one. */
export async function exportsAhead(
  tx: Tx,
  { id, queuedAt, now }: { id: string; queuedAt: Date; now: Date },
): Promise<number> {
  const { rows } = await tx.execute<{ n: number }>(
    sql`select clinic_exports_ahead(${id}::uuid, ${queuedAt.toISOString()}::timestamptz,
                                    ${now.toISOString()}::timestamptz) as n`,
  );
  return rows[0]?.n ?? 0;
}
