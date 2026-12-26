// A chart registered offline (spec A-05 criterion 25; slice A-05-09; OD-179): A-03's quick
// registration in the upload's transaction, with the clinic's next file number in upload order.
// A probable duplicate never refuses it (the patient is in the clinic now): each candidate A-03's
// rules find is stored as a flag for the owner's merge list (`patient_duplicate_flag`), with one
// audit row `patient.duplicate_flagged` (the two charts' ids only); the answer names only the
// candidates the member may see. A repeat (the same client id and body) answers the chart again
// and flags nothing new.
import type { CreatePatientRequest } from '@shifa/contracts';
import { patientDuplicateFlag, type Tx } from '@shifa/db';
import type { RequestScope } from '../../access/index.ts';
import { audit } from './chart-input.ts';
import type { MemberAccess } from './charts.ts';
import { registerChart } from './register.ts';
import { visibleIds } from './visibility.ts';

export interface OfflineChart {
  id: string;
  fileNumber: number;
  /** Probable duplicates the member may see (ids); the hidden ones are flagged only. */
  duplicateOf: string[];
}

export async function offlineChart(
  tx: Tx,
  scope: RequestScope,
  access: MemberAccess,
  input: CreatePatientRequest,
  commandId: string,
  now: Date,
  requestId: string,
  hashKey: Buffer,
): Promise<OfflineChart> {
  // Always short: the device shows no custom field, and the patient's walk-in and money follow.
  const done = await registerChart(tx, scope, access, input, now, requestId, hashKey, 'flag', true);
  const { row, reader, candidates } = done;
  for (const candidateId of candidates) {
    await tx
      .insert(patientDuplicateFlag)
      .values({ tenantId: scope.tenantId, patientId: row.id, candidateId, commandId })
      .onConflictDoNothing();
    await audit(tx, scope, 'patient.duplicate_flagged', row.id, requestId, { candidateId });
  }
  const visible = await visibleIds(tx, reader.viewer, candidates);
  return {
    id: row.id,
    fileNumber: row.fileNumber,
    duplicateOf: candidates.filter((id) => visible.has(id)),
  };
}
