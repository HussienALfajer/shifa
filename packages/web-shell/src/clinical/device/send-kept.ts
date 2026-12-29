// Sends one kept row (slice A-07-16; spec A-07 criteria 27, 39, 43): the note as the open page would
// have (the same saver, over the versions it was typed on), vitals and diagnoses as they were
// recorded, with their own time and `commandId`. Whose session answers is asked before a row goes
// and before a refusal is believed: another tab may have switched it, and a set of vitals sent then
// would carry another member's name.
import type { ShellClient } from '../../client.ts';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import { notTheirs } from '../files/queue-owner.ts';
import type { QueueOwner } from '../files/queue-store.ts';
import { draftSender } from '../prescription/data.ts';
import { DraftSaver } from '../prescription/draft-saver.ts';
import { teethSender } from '../teeth/send-teeth.ts';
import { TeethSaver } from '../teeth/teeth-saver.ts';
import { NoteSaver } from '../visit/note-saver.ts';
import { noteSender } from '../visit/send-note.ts';
import type {
  KeptDiagnosis,
  KeptDraft,
  KeptPrescription,
  KeptTeethRow,
  KeptVitals,
} from './store.ts';

type Api = ShellClient['api'];
type QueuedWrite = KeptVitals | KeptDiagnosis;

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
    inNote: draft.note.sections.flatMap(({ linkId, held }) =>
      (held.noted ?? []).map((n) => ({ ...n, linkId })),
    ),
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

export type RxOutcome =
  | { kind: 'sent' }
  | { kind: 'later' }
  | { kind: 'stopped'; problem: string; draft: KeptPrescription['draft'] };

/** Nobody reads the check of a draft no page has open. */
const UNREAD = { allergyState: 'not_recorded', namesOnly: false } as const;

/**
 * A prescription's draft as its open page would send it (A-08-08), over the version it was typed on.
 * One changed elsewhere since stops, for its doctor to choose; so does one issued meanwhile, and a
 * free line whose instruction was never written.
 */
export async function sendRx(
  api: Api,
  owner: QueueOwner,
  row: KeptPrescription,
): Promise<RxOutcome> {
  if (await notTheirs(api, owner)) return { kind: 'later' };
  const saver = new DraftSaver({
    prescription: {
      lines: [],
      advice: null,
      version: row.draft.version,
      updatedAt: new Date(row.at).toISOString(),
      safety: { ...UNREAD, compared: [], unchecked: [], agentsUnknown: [] },
    },
    send: draftSender(api, row.id),
  });
  const close = saver.open();
  saver.restore(row.draft);
  await saver.flush();
  close();
  const draft = saver.kept();
  if (draft === null) return { kind: 'sent' };
  const { state } = saver.view();
  if (state.kind === 'stale') return { kind: 'stopped', problem: 'draft_changed', draft };
  if (state.kind === 'incomplete') return { kind: 'stopped', problem: 'draft_incomplete', draft };
  if (state.kind !== 'refused' || (await notTheirs(api, owner))) return { kind: 'later' };
  return { kind: 'stopped', problem: state.closed ? 'draft_closed' : 'draft_refused', draft };
}

export type TeethOutcome =
  | { kind: 'sent' }
  | { kind: 'later' }
  | { kind: 'stopped'; problem: string; teeth: KeptTeethRow['teeth'] };

/**
 * What was recorded on the teeth, as its open visit would send it (B-01-05). A tooth another wrote on
 * since, or a refusal, stops the row once the rest is sent; a signed visit stops it whole.
 */
export async function sendTeeth(
  api: Api,
  owner: QueueOwner,
  row: KeptTeethRow,
): Promise<TeethOutcome> {
  const send = teethSender(api, row.visitId);
  const saver = new TeethSaver({
    visitId: row.visitId,
    me: '',
    // Asked before each part of a long row: somebody else may have signed in meanwhile.
    send: async (body) => ((await notTheirs(api, owner)) ? { kind: 'none' } : send(body)),
  });
  saver.restore(row.teeth);
  const end = await saver.flush();
  const teeth = saver.kept();
  if (teeth === null) return { kind: 'sent' };
  if (end === 'conflict' || end === 'refused') return { kind: 'stopped', problem: end, teeth };
  const { state } = saver.view();
  if (state.kind !== 'closed' || (await notTheirs(api, owner))) return { kind: 'later' };
  return { kind: 'stopped', problem: state.code, teeth };
}

const post = (api: Api, row: QueuedWrite): Promise<ClinicalResult<unknown>> =>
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

export async function sendWrite(
  api: Api,
  owner: QueueOwner,
  row: QueuedWrite,
): Promise<KeptOutcome> {
  if (await notTheirs(api, owner)) return { kind: 'later' };
  const result = await post(api, row);
  if (result.kind === 'ok') return { kind: 'sent' };
  if (result.kind === 'noAnswer' || result.status === 429 || result.status === 401)
    return { kind: 'later' };
  if (await notTheirs(api, owner)) return { kind: 'later' };
  return { kind: 'stopped', problem: TOLD.find((r) => result.reasons.includes(r)) ?? result.code };
}
