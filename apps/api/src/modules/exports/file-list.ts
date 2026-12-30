// The clinic's files in the archive (spec A-12 criteria 34–36): which there are, listed from the same
// snapshot as the tables, and what each is. Their names in the ZIP are ids, since a ZIP hides no name;
// `files/index.csv`, which it does hide, says whose each is.
import type { StoredPurposeName } from '@shifa/db';
import { sql } from 'drizzle-orm';
import type { ExportStorage, UsedFile } from '../files/index.ts';
import type { Snapshot } from './snapshot.ts';
import { CODE_WORDS } from './words-codes.ts';

const BATCH = 2_000;
const FOLDERS: Readonly<Partial<Record<StoredPurposeName, string>>> = {
  attachment: 'attachments',
  document: 'documents',
  plan_signature: 'plan-signatures',
  consent_signature: 'consent-signatures',
  expense_photo: 'expense-photos',
  logo: 'branding',
  signature: 'branding',
  stamp: 'branding',
};
const PLAIN: readonly StoredPurposeName[] = ['expense_photo', 'logo', 'signature', 'stamp'];
/** Of patients: kept from who may not read the clinical record, down to their line in the list. */
export const CLINICAL: readonly StoredPurposeName[] = [
  'attachment',
  'document',
  'plan_signature',
  'consent_signature',
];
/** What an owner may take: patients' files need the right to read the clinical record. */
export const purposesOf = (clinical: boolean): readonly StoredPurposeName[] =>
  clinical ? [...CLINICAL, ...PLAIN] : PLAIN;

const ENDINGS: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

type About = Record<'file_id', string> &
  Record<'file_number' | 'patient' | 'code' | 'about' | 'on_date', string | null>;

export interface ListedFile {
  readonly file: UsedFile;
  readonly path: string;
  readonly about: Omit<About, 'file_id'> | null;
}

const pathOf = (file: UsedFile): string =>
  `files/${FOLDERS[file.purpose] ?? 'other'}/${file.id}.${ENDINGS[file.mime] ?? 'bin'}`;

const CLINICAL_ABOUT = sql`
  select a.file_id::text as file_id, p.file_number::text as file_number,
         concat_ws(' ', p.given_name, p.father_name, p.family_name) as patient,
         'attachment.type/' || a.type as code, null::text as about, a.paper_date::text as on_date
    from attachment a
    join patient p on p.tenant_id = a.tenant_id and p.id = a.patient_id
   where a.tenant_id = current_tenant_id()
  union all
  select f.file_id::text, p.file_number::text,
         concat_ws(' ', p.given_name, p.father_name, p.family_name),
         'clinical_document.kind/' || d.kind,
         d.year::text || '-' || lpad(d.sequence::text, 6, '0'),
         to_char(d.issued_at at time zone 'UTC', 'YYYY-MM-DD')
    from document_pdf f
    join clinical_document d on d.tenant_id = f.tenant_id and d.id = f.document_id
    join patient p on p.tenant_id = d.tenant_id and p.id = d.patient_id
   where f.tenant_id = current_tenant_id() and f.file_id is not null
  union all
  select a.signature_file_id::text, p.file_number::text,
         concat_ws(' ', p.given_name, p.father_name, p.family_name),
         'stored_file.purpose/plan_signature', o.number,
         to_char(a.recorded_at at time zone 'UTC', 'YYYY-MM-DD')
    from dental_answer a
    join dental_offer o on o.tenant_id = a.tenant_id and o.id = a.offer_id
    join dental_plan d on d.tenant_id = a.tenant_id and d.id = a.plan_id
    join patient p on p.tenant_id = d.tenant_id and p.id = d.patient_id
   where a.tenant_id = current_tenant_id() and a.signature_file_id is not null
  union all
  select c.signature_file_id::text, p.file_number::text,
         concat_ws(' ', p.given_name, p.father_name, p.family_name),
         'stored_file.purpose/consent_signature',
         d.year::text || '-' || lpad(d.sequence::text, 6, '0'),
         to_char(d.issued_at at time zone 'UTC', 'YYYY-MM-DD')
    from dental_consent c
    join clinical_document d on d.tenant_id = c.tenant_id and d.id = c.document_id
    join patient p on p.tenant_id = c.tenant_id and p.id = c.patient_id
   where c.tenant_id = current_tenant_id() and c.signature_file_id is not null`;

const PLAIN_ABOUT = sql`
  select h.file_id::text as file_id, null::text as file_number, null::text as patient,
         'cash_movement.kind/' || m.kind as code, c.label as about,
         to_char(h.attached_at at time zone 'UTC', 'YYYY-MM-DD') as on_date
    from cash_movement_photo h
    join cash_movement m on m.tenant_id = h.tenant_id and m.id = h.movement_id
    left join expense_category c on c.tenant_id = m.tenant_id and c.id = m.expense_category_id
   where h.tenant_id = current_tenant_id()
  union all
  select x.file_id::text, null, null, null, m.display_name, null
    from doctor_print_profile d
    join membership m on m.tenant_id = d.tenant_id and m.id = d.member_id
    cross join lateral (values (d.signature_file_id), (d.stamp_file_id)) as x (file_id)
   where d.tenant_id = current_tenant_id() and x.file_id is not null`;

export async function listFiles(
  snapshot: Snapshot,
  storage: ExportStorage,
  clinical: boolean,
): Promise<ListedFile[]> {
  const about = new Map<string, About>();
  for (const query of [PLAIN_ABOUT, ...(clinical ? [CLINICAL_ABOUT] : [])]) {
    for await (const page of snapshot.pages<About>(query)) {
      for (const row of page) about.set(row.file_id, row);
    }
  }
  const listed: ListedFile[] = [];
  let after: string | null = null;
  for (;;) {
    const from: string | null = after;
    const page: UsedFile[] = await snapshot.turn((tx) =>
      storage.used(tx, purposesOf(clinical), from, BATCH),
    );
    for (const file of page) {
      listed.push({ file, path: pathOf(file), about: about.get(file.id) ?? null });
    }
    if (page.length < BATCH) return listed;
    after = page.at(-1)?.id ?? null;
  }
}

/** «نتيجة تحليل», «وصفة 2026-000012»: what a file is, in words. */
export function aboutText(listed: ListedFile): string | null {
  const [of = '', code = ''] = (listed.about?.code ?? '').split('/');
  const kind = CODE_WORDS[of]?.[code] ?? CODE_WORDS['stored_file.purpose']?.[listed.file.purpose];
  const text = [kind, listed.about?.about].filter((part) => part).join(' ');
  return text === '' ? null : text;
}
