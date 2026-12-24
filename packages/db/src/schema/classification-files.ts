// The file tables of the classification (spec A-07 criteria 23, 24; slice A-07-08), apart from
// classification.ts to keep that file within the length limit; it spreads them in.
import type { TableClassification } from './classification.ts';

/**
 * SECURITY DEFINER functions of what is made in the background (A-12-04): owned by the NOLOGIN role
 * shifa_export, which reads a few columns of report_file and clinic_export alone; EXECUTE for
 * shifa_app alone. Pinned in test/export-policies.test.ts. Signature → what the job does with it.
 */
export const EXPORT_FUNCTIONS: Readonly<Record<string, string>> = {
  'made_files_due(timestamp with time zone,integer)':
    'the clinics with a report file or a full export to go on with or to delete: their ids only; the jobs then open each clinic’s own scope',
  'clinic_exports_ahead(uuid,timestamp with time zone,timestamp with time zone)':
    'how many full exports of any clinic run, or wait since before this one (an integer): its place in the line',
};
const EXPORT_LINE =
  'shifa_export (NOLOGIN) reads ids, states and times by column through made_files_due() and clinic_exports_ahead() (EXPORT_FUNCTIONS) only (spec A-12 criteria 30, 39, 40)';

export const FILE_TABLES = {
  // A-07-08: the clinic's bucket is made; uploads on their way (removed once expired); the files,
  // each with its wrapped data key (kept from the moment something uses it: `stored_file_guard`).
  tenant_storage: { kind: 'tenant' },
  upload_session: { kind: 'tenant' },
  stored_file: { kind: 'tenant' },
  // A-12-03: reports asked for as files (the file is deleted after a day, its row a day later).
  report_file: { kind: 'tenant', roleAccess: { report_file_due_read: EXPORT_LINE } },
  // A-12-04: the clinic's full exports and their parts (a part's bytes and key go after 72 hours;
  // the lines stay, as the owners' list of who took the clinic's data and when).
  clinic_export: { kind: 'tenant', roleAccess: { clinic_export_line_read: EXPORT_LINE } },
  clinic_export_part: { kind: 'tenant' },
} satisfies TableClassification;
