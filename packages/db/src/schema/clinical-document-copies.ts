// What happens to an issued document afterwards (spec A-08 criteria 21, 22, 26, 27; ADR-0058; slice
// A-08-04). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant
// policy (custom migration), an isolation case each.
// * document_pdf: the file kept with a document. The row is written with the document and says a
//   copy is owed; the API makes the PDF, stores it encrypted and names it here, once: a guard lets
//   nothing replace it (its hash is on `stored_file`).
// * document_print: one row a print, append-only: who, when, and what the paper said at its head.
//   The first is the original.
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { clinicalDocument } from './clinical-documents.ts';
import { storedFile } from './files.ts';
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const PRINT_MARKS = ['original', 'copy', 'cancelled'] as const;
export type PrintMarkName = (typeof PRINT_MARKS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const documentPdf = pgTable(
  'document_pdf',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    documentId: uuid('document_id').notNull(),
    /** Null while the copy is owed. */
    fileId: uuid('file_id'),
    storedAt: at('stored_at'),
    attempts: integer('attempts').notNull().default(0),
    /** When it may be tried again. */
    nextAttemptAt: at('next_attempt_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'document_pdf_pkey', columns: [t.tenantId, t.id] }),
    unique('document_pdf_tenant_id_document_id_key').on(t.tenantId, t.documentId),
    index('document_pdf_tenant_id_next_attempt_at_owed_idx')
      .on(t.tenantId, t.nextAttemptAt)
      .where(sql`${t.fileId} is null`),
    foreignKey({
      name: 'document_pdf_document_fk',
      columns: [t.tenantId, t.documentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    foreignKey({
      name: 'document_pdf_file_fk',
      columns: [t.tenantId, t.fileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    check(
      'document_pdf_check',
      sql`(${t.fileId} is null) = (${t.storedAt} is null) and ${t.attempts} >= 0`,
    ),
  ],
);

export const documentPrint = pgTable(
  'document_print',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    documentId: uuid('document_id').notNull(),
    /** The client's `commandId`: sent again, it is the same print. */
    commandId: uuid('command_id').notNull(),
    mark: text('mark').$type<PrintMarkName>().notNull(),
    printedBy: uuid('printed_by').notNull(),
    printedAt: at('printed_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'document_print_pkey', columns: [t.tenantId, t.id] }),
    unique('document_print_tenant_id_command_id_key').on(t.tenantId, t.commandId),
    index('document_print_tenant_id_document_id_printed_at_idx').on(
      t.tenantId,
      t.documentId,
      t.printedAt,
    ),
    foreignKey({
      name: 'document_print_document_fk',
      columns: [t.tenantId, t.documentId],
      foreignColumns: [clinicalDocument.tenantId, clinicalDocument.id],
    }),
    check('document_print_check', sql`${t.mark} in (${words(PRINT_MARKS)})`),
  ],
);
