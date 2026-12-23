// What a clinic prints with (spec A-08 criteria 28–31, 53; slice A-08-02). Tenant tables: tenant_id
// leads every key, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case
// each. No row before the first save: the API answers the defaults.
// * clinic_branding: the letterhead's texts and logo; `version` counts the saves of the whole page
//   «هوية العيادة والطباعة», its branches and layouts included.
// * branch_branding: what a branch prints instead; null takes the clinic's.
// * print_layout: one row per version of a document kind's layout, written once: an issued document
//   names the version it was printed with, and so prints the same again.
// * doctor_print_profile: a member's own title, specialty, number, signature and stamp in this
//   clinic. The images are the files module's; only their owner reads them.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { storedFile } from './files.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const PRINT_KINDS = ['prescription', 'report'] as const;
export type PrintKindName = (typeof PRINT_KINDS)[number];
export const PRINT_PAPERS = ['a5', 'a4'] as const;
export type PrintPaperName = (typeof PRINT_PAPERS)[number];
export const PRINT_HEADERS = ['system', 'preprinted'] as const;
export type PrintHeaderName = (typeof PRINT_HEADERS)[number];
export const LOGO_PLACES = ['right', 'centre', 'none'] as const;
export type LogoPlaceName = (typeof LOGO_PLACES)[number];
export const PRINT_TEXT_SIZES = ['normal', 'large'] as const;
export type PrintTextSizeName = (typeof PRINT_TEXT_SIZES)[number];
export const DOCTOR_TITLES = ['dr', 'prof_dr'] as const;
export type DoctorTitleName = (typeof DOCTOR_TITLES)[number];
export const LICENCE_KINDS = ['licence', 'syndicate'] as const;
export type LicenceKindName = (typeof LICENCE_KINDS)[number];
export const SIGNING_CHOICES = ['hand', 'image'] as const;
export type SigningChoiceName = (typeof SIGNING_CHOICES)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const clinicBranding = pgTable(
  'clinic_branding',
  {
    tenantId: tenantId().primaryKey(),
    printedName: text('printed_name').notNull(),
    secondLine: text('second_line'),
    footer: text('footer'),
    showAddress: boolean('show_address').notNull(),
    showPhones: boolean('show_phones').notNull(),
    logoFileId: uuid('logo_file_id'),
    version: integer('version').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    updatedAt: at('updated_at').notNull(),
  },
  (t) => [
    foreignKey({
      name: 'clinic_branding_logo_fk',
      columns: [t.tenantId, t.logoFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    check(
      'clinic_branding_check',
      sql`char_length(${t.printedName}) between 1 and 120 and char_length(${t.secondLine}) between 1 and 120 and char_length(${t.footer}) between 1 and 300 and ${t.version} >= 1`,
    ),
  ],
);

export const branchBranding = pgTable(
  'branch_branding',
  {
    tenantId: tenantId(),
    branchId: uuid('branch_id').notNull(),
    secondLine: text('second_line'),
    footer: text('footer'),
  },
  (t) => [
    primaryKey({ name: 'branch_branding_pkey', columns: [t.tenantId, t.branchId] }),
    foreignKey({
      name: 'branch_branding_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check(
      'branch_branding_check',
      sql`char_length(${t.secondLine}) between 1 and 120 and char_length(${t.footer}) between 1 and 300`,
    ),
  ],
);

export const printLayout = pgTable(
  'print_layout',
  {
    tenantId: tenantId(),
    /** What an issued document names. */
    id: uuid('id').notNull().default(sql`uuidv7()`),
    kind: text('kind').$type<PrintKindName>().notNull(),
    /** From 1, by kind; the highest is the one new documents take. */
    version: integer('version').notNull(),
    paper: text('paper').$type<PrintPaperName>().notNull(),
    header: text('header').$type<PrintHeaderName>().notNull(),
    /** Left empty on preprinted paper; kept while the header is the system's. */
    topMm: integer('top_mm').notNull(),
    bottomMm: integer('bottom_mm').notNull(),
    logo: text('logo').$type<LogoPlaceName>().notNull(),
    textSize: text('text_size').$type<PrintTextSizeName>().notNull(),
    fileNumber: boolean('file_number').notNull(),
    createdBy: uuid('created_by').notNull(),
    createdAt: at('created_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'print_layout_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('print_layout_tenant_id_kind_version_key').on(t.tenantId, t.kind, t.version),
    check(
      'print_layout_check',
      sql`${t.kind} in (${words(PRINT_KINDS)}) and ${t.version} >= 1 and ${t.paper} in (${words(PRINT_PAPERS)}) and (${t.kind} <> 'report' or ${t.paper} = 'a4') and ${t.header} in (${words(PRINT_HEADERS)}) and ${t.topMm} between 20 and 60 and ${t.bottomMm} between 0 and 40 and ${t.logo} in (${words(LOGO_PLACES)}) and ${t.textSize} in (${words(PRINT_TEXT_SIZES)})`,
    ),
  ],
);

export const doctorPrintProfile = pgTable(
  'doctor_print_profile',
  {
    tenantId: tenantId(),
    memberId: uuid('member_id').notNull(),
    title: text('title').$type<DoctorTitleName>().notNull(),
    specialty: text('specialty').notNull(),
    /** The doctor's own statement until A-11 verifies it: which number it is, and the number. */
    licenceKind: text('licence_kind').$type<LicenceKindName>().notNull(),
    licence: text('licence'),
    signatureFileId: uuid('signature_file_id'),
    /** Whether the cleaned picture is printed, or the photo as it was sent. */
    signatureClean: boolean('signature_clean').notNull().default(true),
    stampFileId: uuid('stamp_file_id'),
    stampClean: boolean('stamp_clean').notNull().default(true),
    defaultSigning: text('default_signing').$type<SigningChoiceName>().notNull(),
    version: integer('version').notNull(),
    updatedAt: at('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'doctor_print_profile_pkey', columns: [t.tenantId, t.memberId] }),
    foreignKey({
      name: 'doctor_print_profile_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'doctor_print_profile_signature_fk',
      columns: [t.tenantId, t.signatureFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    foreignKey({
      name: 'doctor_print_profile_stamp_fk',
      columns: [t.tenantId, t.stampFileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
    check(
      'doctor_print_profile_check',
      sql`${t.title} in (${words(DOCTOR_TITLES)}) and char_length(${t.specialty}) between 1 and 80 and ${t.licenceKind} in (${words(LICENCE_KINDS)}) and char_length(${t.licence}) between 1 and 40 and ${t.version} >= 1`,
    ),
    // «توقيع وختم بالصورة» needs the picture (criterion 30).
    check(
      'doctor_print_profile_signing_check',
      sql`${t.defaultSigning} in (${words(SIGNING_CHOICES)}) and (${t.defaultSigning} = 'hand' or ${t.signatureFileId} is not null)`,
    ),
  ],
);
