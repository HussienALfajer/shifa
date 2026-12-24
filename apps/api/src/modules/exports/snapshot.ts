// The clinic's rows as they stood at one moment (spec A-12 criterion 35): one READ ONLY, REPEATABLE
// READ transaction for every table and book, so all of them agree and a write made meanwhile stays
// out. Rows are read a page at a time through a cursor. While the storage takes what was written, the
// transaction would stand idle: a small question every few seconds keeps it, and only when nothing
// else is asked (one question at a time on its connection).
import type { ExportTable, Tx } from '@shifa/db';
import { type SQL, sql } from 'drizzle-orm';

const AWAKE_MS = 4_000;
const PAGE = 2_000;

export type TextRow = Readonly<Record<string, string | null>>;

const ident = (name: string) => sql.identifier(name);

/** One column as text that says all of it: a moment in UTC, a list as JSON. */
function asText(name: string, type: string): SQL {
  const column = ident(name);
  if (type === 'bytea') throw new Error(`${name}: bytes have no place in a table's file`);
  if (type.endsWith('[]')) return sql`to_json(${column})::text as ${column}`;
  if (type === 'timestamp with time zone') {
    return sql`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as ${column}`;
  }
  return sql`${column}::text as ${column}`;
}

/** The rows of `table` that the export takes: this clinic's, named again beside RLS. */
function rowsOf(table: ExportTable, extra: SQL | null): SQL {
  const terms = [
    ...(table.tenant ? [sql`tenant_id = current_tenant_id()`] : []),
    // The decision's own words (export-decisions.ts), never anyone's input.
    ...(table.where === null ? [] : [sql`(${sql.raw(table.where)})`]),
    ...(extra ? [extra] : []),
  ];
  if (terms.length === 0) throw new Error(`${table.name}: no rule says whose rows these are`);
  return sql`from ${ident(table.name)} where ${sql.join(terms, sql` and `)}`;
}

export class Snapshot {
  readonly #tx: Tx;
  #last: Promise<unknown> = Promise.resolve();
  #busy = false;
  #cursors = 0;

  private constructor(tx: Tx) {
    this.#tx = tx;
  }

  /** `work` with the snapshot of `tx`, a transaction that has asked nothing yet. */
  static async use<T>(tx: Tx, work: (snapshot: Snapshot) => Promise<T>): Promise<T> {
    const snapshot = new Snapshot(tx);
    await snapshot.ask(sql`set transaction read only`);
    const awake = setInterval(() => {
      if (snapshot.#busy) return;
      // A connection lost shows at the next real question.
      snapshot.ask(sql`select 1`).catch(() => undefined);
    }, AWAKE_MS);
    try {
      return await work(snapshot);
    } finally {
      clearInterval(awake);
      await snapshot.#last.catch(() => undefined);
    }
  }

  /** `question` when the one before it is answered. */
  turn<T>(question: (tx: Tx) => Promise<T>): Promise<T> {
    const answer = this.#last
      .catch(() => undefined)
      .then(async () => {
        this.#busy = true;
        try {
          return await question(this.#tx);
        } finally {
          this.#busy = false;
        }
      });
    this.#last = answer;
    return answer;
  }

  ask<R extends Record<string, unknown>>(query: SQL): Promise<R[]> {
    return this.turn(async (tx) => (await tx.execute<R>(query)).rows);
  }

  async count(table: ExportTable, extra: SQL | null = null): Promise<number> {
    const [row] = await this.ask<{ n: string }>(sql`select count(*) as n ${rowsOf(table, extra)}`);
    return Number(row?.n ?? 0);
  }

  /** Every row the export takes of `table`, by its key, in pages. */
  rows(table: ExportTable, extra: SQL | null = null): AsyncGenerator<TextRow[]> {
    const columns = table.columns.map((c) => asText(c.name, c.type));
    // As the table holds them: the text of a number or a moment sorts otherwise.
    const order = table.key.map((name) => sql`${ident(table.name)}.${ident(name)}`);
    return this.pages<Record<string, string | null>>(
      sql`select ${sql.join(columns, sql`, `)} ${rowsOf(table, extra)}
          order by ${sql.join(order, sql`, `)}`,
    );
  }

  /** What `query` gives, in pages of `size`. */
  async *pages<R extends Record<string, unknown>>(query: SQL, size = PAGE): AsyncGenerator<R[]> {
    this.#cursors += 1;
    const cursor = sql.raw(`export_${String(this.#cursors)}`);
    await this.ask(sql`declare ${cursor} no scroll cursor for ${query}`);
    for (;;) {
      const page = await this.ask<R>(sql`fetch forward ${sql.raw(String(size))} from ${cursor}`);
      if (page.length > 0) yield page;
      if (page.length < size) break;
    }
    await this.ask(sql`close ${cursor}`);
  }
}
