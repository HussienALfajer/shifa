// The file tables of the classification (spec A-07 criteria 23, 24; slice A-07-08), apart from
// classification.ts to keep that file within the length limit; it spreads them in.
import type { TableClassification } from './classification.ts';

export const FILE_TABLES: TableClassification = {
  // A-07-08: the clinic's bucket is made; uploads on their way (removed once expired); the files,
  // each with its wrapped data key (kept from the moment something uses it: `stored_file_guard`).
  tenant_storage: { kind: 'tenant' },
  upload_session: { kind: 'tenant' },
  stored_file: { kind: 'tenant' },
  // A-12-03: reports asked for as files (the file is deleted after a day, its row a day later).
  report_file: { kind: 'tenant' },
};
