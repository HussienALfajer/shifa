// The clinical tables of the classification (spec A-07; slices from A-07-02), apart from
// classification.ts to keep that file within the length limit; it spreads them in. Every one is a
// tenant table (a clinical record is always tenant data).
import type { TableClassification } from './classification.ts';

export const CLINICAL_TABLES: TableClassification = {
  // A-07-02: visits, their note by section (updated in place while a draft), the texts a save
  // replaced (append-only) and the command ids of clinical writes (append-only).
  visit: { kind: 'tenant' },
  visit_section: { kind: 'tenant' },
  visit_section_revision: { kind: 'tenant', access: 'append-only' },
  clinical_command: { kind: 'tenant', access: 'append-only' },
  // A-07-03: vitals (corrected in place while the visit is a draft), the values a correction
  // replaced (append-only), the clinic's reference ranges and its clinical settings row.
  vital_set: { kind: 'tenant' },
  vital_set_revision: { kind: 'tenant', access: 'append-only' },
  vital_range: { kind: 'tenant' },
  clinical_setup: { kind: 'tenant' },
};
