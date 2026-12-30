// A sent file joins its chart (slice A-07-14; the screen contract's «Attach» row): with its type, date
// and visit, once whatever happens to the answer (`commandId`).
import type { ShellClient } from '../../client.ts';
import { isOutage } from '../../deadline.ts';
import { clinicalResult } from '../data.ts';
import type { QueuedFile } from './queue-store.ts';
import type { SendOutcome } from './send-file.ts';

export type AttachOutcome =
  | { kind: 'attached' }
  /** The server no longer has the file: from the beginning. */
  | { kind: 'again' }
  | Exclude<SendOutcome, { kind: 'sent' } | { kind: 'stopped' }>;

/** `late`: it waited so long that «the visit the patient is in now» would be another one. */
export async function attachSent(
  api: ShellClient['api'],
  file: QueuedFile,
  fileId: string,
  late: boolean,
): Promise<AttachOutcome> {
  const { visit } = file;
  const visitId =
    visit.kind === 'visit' ? visit.id : visit.kind === 'none' || late ? null : undefined;
  const server = { status: 0 };
  const result = await clinicalResult(async () => {
    const answer = await api.POST('/clinical/patients/{id}/attachments', {
      params: { path: { id: file.patientId } },
      body: {
        commandId: file.commandId,
        fileId,
        type: file.type,
        paperDate: file.paperDate,
        ...(visitId === undefined ? {} : { visitId }),
        ...(file.teeth === undefined || file.teeth.length === 0 ? {} : { teeth: file.teeth }),
      },
    });
    server.status = answer.response.status;
    return answer;
  });
  if (result.kind === 'ok') return { kind: 'attached' };
  if (result.kind === 'noAnswer')
    return server.status === 0 || isOutage(server.status)
      ? { kind: 'lost' }
      : { kind: 'later', afterMs: null };
  // Only this file ever carried this id: an earlier try landed, its answer did not.
  if (result.code === 'command_id_taken') return { kind: 'attached' };
  if (result.status === 401) return { kind: 'signedOut' };
  // The device is in a patient's hands (B-02-09): not a try of this file.
  if (result.status === 423) return { kind: 'lost' };
  if (result.status === 429) return { kind: 'later', afterMs: null };
  if (result.code === 'file_not_found') return { kind: 'again' };
  const code = result.reasons.includes('paper_date_future') ? 'paper_date_future' : result.code;
  return { kind: 'refused', code, limit: null };
}
