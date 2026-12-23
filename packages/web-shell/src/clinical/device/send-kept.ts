// Sends one kept row (slice A-07-16; spec A-07 criteria 27, 39, 43): the note as the open page would
// have (the same saver, over the versions it was typed on), vitals and diagnoses as they were
// recorded, with their own time and `commandId`. Whose session answers is asked before a row goes
// and before a refusal is believed: another tab may have switched it, and a set of vitals sent then
// would carry another member's name.
import type { ShellClient } from '../../client.ts';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import { notTheirs } from '../files/queue-owner.ts';
import type { QueueOwner } from '../files/queue-store.ts';
import { NoteSaver } from '../visit/note-saver.ts';
import { noteSender } from '../visit/send-note.ts';
import type { KeptDraft, KeptWrite } from './store.ts';

type Api = ShellClient['api'];

export type KeptOutcome =
  | { kind: 'sent' }
  /** Stays as it is and is tried again. */
  | { kind: 'later' }
  /** Waits for its member; a note may have been saved in part. */
  | { kind: 'stopped'; problem: string; note?: KeptDraft['note'] };

export async function sendDraft(
  api: Api,
  owner: QueueOwner,
  draft: KeptDraft,
): Promise<KeptOutcome> {
  if (await notTheirs(api, owner)) return { kind: 'later' };
  const saver = new NoteSaver({
    sections: draft.note.sections.map(({ linkId, held }) => ({ linkId, ...held })),
    updatedAt: new Date(draft.at).toISOString(),
    send: noteSender(api, draft.id),
  });
  const close = saver.open();
  saver.restore(draft.note);
  const end = await saver.flush();
  close();
  if (end === 'saved') return { kind: 'sent' };
  const { state } = saver.view();
  const note = saver.kept() ?? draft.note;
  if (end === 'conflict') return { kind: 'stopped', problem: 'conflict', note };
  if (state.kind !== 'refused' || (await notTheirs(api, owner))) return { kind: 'later' };
  return { kind: 'stopped', problem: state.code, note };
}

const post = (api: Api, row: KeptWrite): Promise<ClinicalResult<unknown>> =>
  row.kind === 'vitals'
    ? clinicalResult(() => api.POST('/clinical/vitals', { body: row.body }))
    : clinicalResult(() =>
        api.POST('/clinical/visits/{id}/diagnoses', {
          params: { path: { id: row.visitId } },
          body: row.body,
        }),
      );

/** The reasons that say more than their code. */
const TOLD = ['taken_at', 'appointment_not_arrived'];

export async function sendWrite(api: Api, owner: QueueOwner, row: KeptWrite): Promise<KeptOutcome> {
  if (await notTheirs(api, owner)) return { kind: 'later' };
  const result = await post(api, row);
  if (result.kind === 'ok') return { kind: 'sent' };
  if (result.kind === 'noAnswer' || result.status === 429 || result.status === 401)
    return { kind: 'later' };
  if (await notTheirs(api, owner)) return { kind: 'later' };
  return { kind: 'stopped', problem: TOLD.find((r) => result.reasons.includes(r)) ?? result.code };
}
