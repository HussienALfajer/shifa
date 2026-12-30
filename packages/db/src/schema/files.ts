// The clinics' files (spec A-07 criteria 23, 24; ADR-0054; slice A-07-08). The bytes are in Garage,
// encrypted by the API; a row holds the file's data key wrapped by the clinic's key, so a file whose
// row is gone cannot be read any more. Tenant tables: ENABLE + FORCE RLS, an isolation case each.
// * tenant_storage: the clinic's bucket is made, and by which root key its Garage key is derived.
//   No secret.
// * upload_session: an upload on its way, resumed from `received`. The API removes it, its staged
//   chunks and a file nothing used once `expires_at` has passed.
// * stored_file: a committed file, its type found by content. Whatever uses it (an attachment, an
//   expense) sets `claimed_at` in its own transaction; from then on the row stays
//   (`stored_file_guard`).
// The file's name is sealed like its content: never in clear here, in a log, a URL or an audit row.
import { sql } from 'drizzle-orm';
import {
  boolean,
  bytea,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { SHA256_HEX_CHECK } from './columns.ts';
import { patient } from './patients.ts';
import { tenant } from './platform.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const FILE_PURPOSES = [
  'attachment',
  'expense_photo',
  // A-08-02: the clinic's logo, a doctor's signature and stamp
  'logo',
  'signature',
  'stamp',
] as const;
export type FilePurposeName = (typeof FILE_PURPOSES)[number];
/**
 * What is stored: what was uploaded, the PDFs the API makes of issued documents (A-08-04) and the
 * reports it makes as files (A-12-03: never claimed, so that they can be deleted); and what a patient
 * drew to accept a dental plan (B-02-02).
 */
const STORED_PURPOSES = [
  ...FILE_PURPOSES,
  'document',
  'report',
  'plan_signature',
  'consent_signature',
] as const;
export type StoredPurposeName = (typeof STORED_PURPOSES)[number];
export const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
export type FileTypeName = (typeof FILE_TYPES)[number];
/** What is stored beside what may be uploaded: an Excel file the API made (A-12-03). */
export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const STORED_TYPES = [...FILE_TYPES, XLSX_TYPE] as const;
export type StoredTypeName = (typeof STORED_TYPES)[number];
export const UPLOAD_STATES = ['open', 'committed', 'cancelled', 'expired'] as const;
export type UploadStateName = (typeof UPLOAD_STATES)[number];
/** 20 MB (OD-231). */
const MAX_FILE_BYTES = 20 * 1024 * 1024;

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });
/** What both tables keep of a file: its sealed name and its wrapped data key. */
const sealed = () => ({
  /** Null: the file came without a name. */
  nameSealed: bytea('name_sealed'),
  /** The root key the data key is wrapped under (rotation moves it). */
  keyId: text('key_id').notNull(),
  wrappedKey: bytea('wrapped_key').notNull(),
});
const KEY_ID = sql.raw(`'^[a-z0-9][a-z0-9-]{0,31}$'`);
/** Nonce (12), sealed key (32), tag (16). */
const WRAPPED_BYTES = sql.raw('60');

export const tenantStorage = pgTable(
  'tenant_storage',
  {
    tenantId: tenantId().primaryKey(),
    bucket: text('bucket').notNull(),
    accessKeyId: text('access_key_id').notNull(),
    /** The root key its Garage key is derived from. */
    keyId: text('key_id').notNull(),
    provisionedAt: at('provisioned_at').notNull(),
  },
  (t) => [
    check(
      'tenant_storage_check',
      sql`${t.bucket} ~ '^[a-z0-9-]{3,63}$' and ${t.accessKeyId} ~ '^GK[0-9a-f]{24}$' and ${t.keyId} ~ ${KEY_ID}`,
    ),
  ],
);

export const uploadSession = pgTable(
  'upload_session',
  {
    tenantId: tenantId(),
    /** Also the id of the file it becomes; the API makes it, since the key is bound to it. */
    id: uuid('id').notNull(),
    purpose: text('purpose').$type<FilePurposeName>().notNull(),
    /** The chart an attachment is for (the day's limit counts by it); null for an expense photo. */
    patientId: uuid('patient_id'),
    /** The user who sends it: nobody else reaches the session. */
    createdBy: uuid('created_by').notNull(),
    declaredMime: text('declared_mime').$type<FileTypeName>().notNull(),
    size: integer('size').notNull(),
    /** Of the whole file, as the client computed it. */
    sha256: text('sha256').notNull(),
    /** Bytes stored so far: where the client goes on from. */
    received: integer('received').notNull().default(0),
    state: text('state').$type<UploadStateName>().notNull().default('open'),
    ...sealed(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'upload_session_pkey', columns: [t.tenantId, t.id] }),
    index('upload_session_tenant_id_patient_id_created_at_idx').on(
      t.tenantId,
      t.patientId,
      t.createdAt,
    ),
    index('upload_session_tenant_id_created_by_created_at_idx').on(
      t.tenantId,
      t.createdBy,
      t.createdAt,
    ),
    index('upload_session_tenant_id_expires_at_idx').on(t.tenantId, t.expiresAt),
    foreignKey({
      name: 'upload_session_patient_fk',
      columns: [t.tenantId, t.patientId],
      foreignColumns: [patient.tenantId, patient.id],
    }),
    check(
      'upload_session_check',
      sql`${t.purpose} in (${words(FILE_PURPOSES)}) and ${t.state} in (${words(UPLOAD_STATES)}) and ${t.declaredMime} in (${words(FILE_TYPES)}) and (${t.purpose} = 'attachment') = (${t.patientId} is not null) and ${t.expiresAt} > ${t.createdAt}`,
    ),
    check(
      'upload_session_size_check',
      sql`${t.size} between 1 and ${sql.raw(String(MAX_FILE_BYTES))} and ${t.received} between 0 and ${t.size} and (${t.state} <> 'committed' or ${t.received} = ${t.size})`,
    ),
    check(
      'upload_session_sealed_check',
      sql`${t.sha256} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.keyId} ~ ${KEY_ID} and octet_length(${t.wrappedKey}) = ${WRAPPED_BYTES} and (${t.nameSealed} is null or octet_length(${t.nameSealed}) <= 1200)`,
    ),
  ],
);

export const storedFile = pgTable(
  'stored_file',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull(),
    purpose: text('purpose').$type<StoredPurposeName>().notNull(),
    createdBy: uuid('created_by').notNull(),
    /** Found by content, never the declared one. */
    mime: text('mime').$type<StoredTypeName>().notNull(),
    size: integer('size').notNull(),
    sha256: text('sha256').notNull(),
    /** A PDF's pages where the file says so plainly; an image's size as shown. */
    pages: integer('pages'),
    width: integer('width'),
    height: integer('height'),
    /** Whether a thumbnail is stored too (images). */
    thumbnail: boolean('thumbnail').notNull(),
    ...sealed(),
    createdAt: at('created_at').notNull(),
    /** When an attachment or an expense took it; null: removed with its upload session. */
    claimedAt: at('claimed_at'),
  },
  (t) => [
    primaryKey({ name: 'stored_file_pkey', columns: [t.tenantId, t.id] }),
    check(
      'stored_file_check',
      sql`${t.purpose} in (${words(STORED_PURPOSES)}) and ${t.mime} in (${words(STORED_TYPES)}) and (${t.mime} <> '${sql.raw(XLSX_TYPE)}' or ${t.purpose} = 'report') and ${t.size} between 1 and ${sql.raw(String(MAX_FILE_BYTES))}`,
    ),
    check(
      'stored_file_shape_check',
      sql`(${t.mime} in ('application/pdf', '${sql.raw(XLSX_TYPE)}')) = (${t.width} is null) and (${t.width} is null) = (${t.height} is null) and (${t.width} is null) = (not ${t.thumbnail}) and (${t.width} is null or (${t.width} >= 1 and ${t.height} >= 1)) and (${t.pages} is null or (${t.pages} >= 1 and ${t.mime} = 'application/pdf'))`,
    ),
    check(
      'stored_file_sealed_check',
      sql`${t.sha256} ~ ${sql.raw(SHA256_HEX_CHECK)} and ${t.keyId} ~ ${KEY_ID} and octet_length(${t.wrappedKey}) = ${WRAPPED_BYTES} and (${t.nameSealed} is null or octet_length(${t.nameSealed}) <= 1200)`,
    ),
  ],
);
