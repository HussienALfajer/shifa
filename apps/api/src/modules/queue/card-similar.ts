// «ملف مشابه» on the queue card (slice A-11a-05; drawing `A11Marks`): the chart an online booking made
// looks like another one. For who answers requests in the branch; for anyone else it stays absent.
import type { QueueEntry } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { similarSeen } from '../appointments/index.ts';
import type { Who } from './access.ts';

export async function attachSimilar(
  tx: Tx,
  who: Who,
  branchId: string,
  entries: Map<string, QueueEntry>,
): Promise<void> {
  const online = [...entries.values()].filter((e) => e.source === 'web' || e.source === 'app');
  const similar = await similarSeen(
    tx,
    who,
    branchId,
    online.map((e) => e.patient.id),
  );
  for (const entry of online) if (similar.has(entry.patient.id)) entry.similar = true;
}
