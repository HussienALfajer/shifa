// The clinic's whole record as one encrypted archive (spec A-12 criteria 34–37, 59; ADR-0062), written
// to `out` as it goes: the tables and the books from one snapshot, then the files that snapshot
// listed, then the index, the dictionary, «اقرأني» and the manifest. What belongs in it is decided in
// @shifa/db (`exportPlan`); clinical tables and patients' files only for an owner who may read them.
import {
  type ExportTable,
  exportPlan,
  type LeftOutTable,
  type ClinicExportStep as Step,
} from '@shifa/db';
import {
  KeyRingError,
  ObjectMissingError,
  SealError,
  StorageUnavailableError,
} from '@shifa/storage';
import { type SQL, sql } from 'drizzle-orm';
import type { RequestScope, TenantDb } from '../../access/index.ts';
import type { ExportStorage, UsedFile } from '../files/index.ts';
import { BOOKS, bookFiles } from './books.ts';
import { asText, BOM, csvFile, csvLine } from './csv.ts';
import { aboutText, CLINICAL, type ListedFile, listFiles } from './file-list.ts';
import { Snapshot, type TextRow } from './snapshot.ts';
import {
  type ArchiveFacts,
  dictionary,
  FILE_INDEX_HEAD,
  type FileCounts,
  type ManifestEntry,
  manifest,
  readme,
} from './texts.ts';
import { ZipWriter } from './zip.ts';

export interface ArchiveOrder {
  readonly withFiles: boolean;
  readonly clinical: boolean;
  /** Kept in memory alone, for as long as the archive is made. */
  readonly password: string;
  readonly now: Date;
}

export interface ArchiveTools {
  readonly tenants: TenantDb;
  readonly storage: ExportStorage;
  readonly scope: RequestScope;
  readonly out: (bytes: Buffer) => Promise<void>;
  readonly progress: (step: Step, done: number, total: number) => void;
  /** Three tries of a read the storage did not answer. */
  readonly thrice: <T>(work: () => Promise<T>) => Promise<T>;
  readonly signal: AbortSignal;
}

const NOT_CLINICAL = 'clinical content: who asked may not read clinical notes';

/** The tables this owner takes, and the others with why. */
export function planFor(clinical: boolean): {
  tables: readonly ExportTable[];
  leftOut: readonly LeftOutTable[];
} {
  const { tables, leftOut } = exportPlan();
  if (clinical) return { tables, leftOut };
  return {
    tables: tables.filter((t) => !t.clinical),
    leftOut: [
      ...leftOut,
      ...tables.filter((t) => t.clinical).map(({ name }) => ({ name, reason: NOT_CLINICAL })),
    ],
  };
}

/** Without the clinical right a patient's file is not even a line in the list of files. */
const onlyOf = (table: ExportTable, clinical: boolean): SQL | null =>
  table.name === 'stored_file' && !clinical
    ? sql`purpose not in (${sql.join(
        CLINICAL.map((purpose) => sql`${purpose}`),
        sql`, `,
      )})`
    : null;

export class Archive {
  readonly #entries: ManifestEntry[] = [];
  readonly #zip: ZipWriter;

  constructor(
    private readonly tools: ArchiveTools,
    private readonly order: ArchiveOrder,
  ) {
    this.#zip = new ZipWriter(tools.out, order.password, order.now);
  }

  async write(): Promise<void> {
    const { tenants, scope, storage, progress } = this.tools;
    const { clinical, withFiles, now } = this.order;
    const { tables, leftOut } = planFor(clinical);
    const { facts, files, rows } = await tenants.read(scope, (tx) =>
      Snapshot.use(tx, async (snapshot) => {
        const known = await this.#facts(snapshot);
        const count = await this.#tables(snapshot, tables);
        await this.#books(snapshot, known.timeZone);
        return {
          facts: { ...known, madeAt: now, withFiles, clinical } satisfies ArchiveFacts,
          files: await listFiles(snapshot, storage, clinical),
          rows: count,
        };
      }),
    );
    const counts = await this.#files(files);
    progress('seal', 0, 1);
    for (const { path, bytes } of dictionary(tables)) await this.#add(path, [bytes]);
    await this.#add('اقرأني.txt', [readme(facts, counts, rows)]);
    await this.#zip.add('manifest.json', [manifest(facts, tables, leftOut, counts, this.#entries)]);
    await this.#zip.close();
  }

  async #add(
    path: string,
    content: AsyncIterable<Buffer> | Iterable<Buffer>,
    { packed = false, rows }: { packed?: boolean; rows?: () => number } = {},
  ): Promise<void> {
    this.tools.signal.throwIfAborted();
    const done = await this.#zip.add(path, content, { packed });
    this.#entries.push({ path, ...done, ...(rows ? { rows: rows() } : {}) });
  }

  async #facts(snapshot: Snapshot): Promise<Pick<ArchiveFacts, 'clinic' | 'madeBy' | 'timeZone'>> {
    const { scope } = this.tools;
    const [row] = await snapshot.ask<{ name: string; zone: string | null; by: string | null }>(sql`
      select t.name,
             (select b.time_zone from branch b
               where b.tenant_id = t.id order by b.created_at, b.id limit 1) as zone,
             (select m.display_name from membership m
               where m.tenant_id = t.id and m.user_id = ${scope.userId}::uuid) as by
        from tenant t where t.id = current_tenant_id()`);
    if (!row) throw new Error('the clinic of an export was not found');
    return {
      clinic: { id: scope.tenantId, name: row.name },
      madeBy: row.by ?? '',
      timeZone: row.zone ?? 'Asia/Damascus',
    };
  }

  /** A CSV file of each table; how many rows they hold. */
  async #tables(snapshot: Snapshot, tables: readonly ExportTable[]): Promise<number> {
    const { progress, signal } = this.tools;
    let all = 0;
    for (const [i, table] of tables.entries()) {
      progress('tables', i, tables.length);
      const extra = onlyOf(table, this.order.clinical);
      const expected = await snapshot.count(table, extra);
      const names = table.columns.map((c) => c.name);
      let rows = 0;
      const lines = async function* (pages: AsyncGenerator<TextRow[]>): AsyncGenerator<Buffer> {
        yield Buffer.from(BOM + csvLine(names), 'utf8');
        for await (const page of pages) {
          signal.throwIfAborted();
          rows += page.length;
          const text = page.map((row) => csvLine(names.map((name) => row[name] ?? null)));
          yield Buffer.from(text.join(''), 'utf8');
        }
      };
      await this.#add(`csv/${table.name}.csv`, lines(snapshot.rows(table, extra)), {
        rows: () => rows,
      });
      // One snapshot: another number would mean that rows were lost on the way.
      if (rows !== expected) throw new Error(`${table.name}: rows were lost on the way`);
      all += rows;
    }
    progress('tables', tables.length, tables.length);
    return all;
  }

  async #books(snapshot: Snapshot, zone: string): Promise<void> {
    const { progress } = this.tools;
    for (const [i, book] of BOOKS.entries()) {
      progress('books', i, BOOKS.length);
      for await (const { name, rows, bytes } of bookFiles(snapshot, book, zone)) {
        await this.#add(`excel/${name}`, [bytes], { packed: true, rows: () => rows });
      }
    }
    progress('books', BOOKS.length, BOOKS.length);
  }

  /** The files, one after another, then their index: of all of them, taken or not. */
  async #files(files: readonly ListedFile[]): Promise<FileCounts> {
    const { progress } = this.tools;
    const { withFiles } = this.order;
    const lines: (string | null)[][] = [];
    let copied = 0;
    let unreadable = 0;
    for (const [i, listed] of files.entries()) {
      if (withFiles) progress('files', i, files.length);
      const bytes = withFiles ? await this.#bytesOf(listed.file) : null;
      if (bytes) {
        await this.#add(listed.path, [bytes], { packed: true });
        copied += 1;
      } else if (withFiles) unreadable += 1;
      lines.push(this.#line(listed, bytes !== null));
    }
    if (withFiles) progress('files', files.length, files.length);
    await this.#add('files/index.csv', [csvFile(FILE_INDEX_HEAD, lines)], {
      rows: () => lines.length,
    });
    return { listed: files.length, copied, unreadable };
  }

  #line(listed: ListedFile, taken: boolean): (string | null)[] {
    const { file, path, about } = listed;
    let state = 'copied';
    if (!taken) state = this.order.withFiles ? 'unreadable' : 'not_taken';
    return [
      file.id,
      taken ? path : null,
      state,
      file.purpose,
      asText(this.#nameOf(file)),
      about?.file_number ?? null,
      about?.patient ?? null,
      aboutText(listed),
      about?.on_date ?? null,
      file.mime,
      String(file.size),
      file.sha256,
    ];
  }

  #nameOf(file: UsedFile): string | null {
    try {
      return this.tools.storage.nameOf(file);
    } catch (err) {
      if (damaged(err)) return null;
      throw err;
    }
  }

  /**
   * Null for a file that is gone or does not open: the export says so and goes on, since the rest of
   * the clinic's record is worth no less. A storage that does not answer stops it.
   */
  async #bytesOf(file: UsedFile): Promise<Buffer | null> {
    const { storage, scope, thrice, signal } = this.tools;
    signal.throwIfAborted();
    try {
      return await thrice(() => storage.read(scope, file));
    } catch (err) {
      if (damaged(err)) return null;
      throw err;
    }
  }
}

const damaged = (err: unknown): boolean =>
  !(err instanceof StorageUnavailableError) &&
  (err instanceof ObjectMissingError || err instanceof SealError || err instanceof KeyRingError);
