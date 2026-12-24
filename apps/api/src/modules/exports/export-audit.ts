// The audit rows of a clinic's full export (spec A-12 criterion 42): ids, codes and counts only.
import { auditEvent, type Tx } from '@shifa/db';

type Row = {
  tenantId: string;
  exportId: string;
  /** Null: no person asked (it finished, its time was over, the starter's role ended). */
  actorId: string | null;
  requestId?: string;
} & (
  | {
      event: 'clinic.export_started';
      data: { files: boolean; clinical: boolean; again: boolean };
    }
  | { event: 'clinic.export_finished'; data: { parts: string } }
  | { event: 'clinic.export_downloaded'; data: { part: string } }
  | {
      event: 'clinic.export_deleted';
      data: { why: 'owner' | 'expired' | 'role_lost' | 'replaced' };
    }
);

export async function auditExport(tx: Tx, row: Row): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: row.tenantId,
    actorId: row.actorId,
    targetId: row.exportId,
    event: row.event,
    requestId: row.requestId ?? null,
    data: row.data,
  });
}
