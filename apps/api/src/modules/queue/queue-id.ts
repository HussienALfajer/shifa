// The id of a shift occurrence's queue (spec A-05 screen contract: `queueId`, "the occurrence's
// id"; slice A-05-02): a name-based UUID (version 5, RFC 9562) of the doctor, the branch, the date
// and the shift's start, in the clinic's own namespace (its tenant id). Stable for the day, so a
// read needs no row; the same occurrence in another clinic has another id. Paths carry it, never a
// name or a time.
import { createHash } from 'node:crypto';

export interface OccurrenceKey {
  memberId: string;
  branchId: string;
  date: string;
  shiftStart: number;
}

const bytesOf = (uuid: string): Buffer => Buffer.from(uuid.replaceAll('-', ''), 'hex');

export function queueIdOf(tenantId: string, occurrence: OccurrenceKey): string {
  const name = `queue:${occurrence.memberId}:${occurrence.branchId}:${occurrence.date}:${String(
    occurrence.shiftStart,
  )}`;
  const hash = createHash('sha1')
    .update(Buffer.concat([bytesOf(tenantId), Buffer.from(name, 'utf8')]))
    .digest();
  const b = hash.subarray(0, 16);
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x50;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = b.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
