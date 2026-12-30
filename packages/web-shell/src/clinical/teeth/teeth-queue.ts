// What waits to be sent and what was asked about it, worked out apart from the saver that holds it
// (slices B-01-05 and B-02-08; `teeth-saver.ts`).
import type { Schemas } from '@shifa/api-client-ts';
import type { Area, Mouth, ToothEvent } from '@shifa/dental-chart';
import { type KeptClash, theirsOf, withClash, writersOf } from './clash.ts';
import {
  charges,
  type Draft,
  isWork,
  madeBy,
  type Queued,
  recordOf,
  sharesTooth,
} from './command.ts';
import type { ServerMouth } from './server-mouth.ts';
import type { AskedCharge, Charged, KeptRefusal, TeethState, TeethView } from './teeth-view.ts';

type Result = Schemas['WriteTeethResult'];
type RefusedCommand = Schemas['RefusedToothCommand'];
export type Told = Omit<RefusedCommand, 'commandId' | 'recordIds'>;

/** What the device held, before what was recorded here meanwhile; what was sent goes as it was. */
export function restoredQueue(
  held: readonly Queued[],
  queue: readonly Queued[],
  sent: ReadonlySet<string>,
): { readonly before: readonly Queued[]; readonly since: readonly Queued[] } {
  const known = new Set(queue.map((q) => q.commandId));
  // Nobody sees any more what it was done on: it is not asked about now.
  const before = held
    .filter((q) => !known.has(q.commandId))
    .map((q): Queued => (charges(q) ? { ...q, quiet: true } : q));
  const since = queue.map((q) => {
    if (sent.has(q.commandId)) return q;
    const ids = before.filter((b) => sharesTooth(b, q.teeth)).map((b) => b.commandId);
    return { ...q, after: [...ids, ...q.after] };
  });
  return { before, since };
}

/** It is not recorded after all: neither is what takes it back, nor what was said of a record it made;
 * nothing else waits for it. */
export function withoutCommand(
  queue: readonly Queued[],
  commandId: string,
): { readonly queue: readonly Queued[]; readonly gone: ReadonlySet<string> } {
  const own = queue.find((q) => q.commandId === commandId);
  const made = new Set(own === undefined ? [] : madeBy(own.draft));
  const gone = new Set(
    queue
      .filter((q) => q === own || q.undoes === commandId || made.has(recordOf(q.draft)))
      .map((q) => q.commandId),
  );
  const left = queue
    .filter((q) => !gone.has(q.commandId))
    .map((q) => ({ ...q, after: q.after.filter((id) => !gone.has(id)) }));
  return { queue: left, gone };
}
/** It was taken back while it was on its way. */
export const isTakenBack = (queue: readonly Queued[], { commandId }: Queued): boolean =>
  queue.some((q) => q.undoes === commandId);

/** Whether what is taken back was all done by `commandId`. */
export function undoesOnly(
  mouth: Mouth,
  events: readonly ToothEvent[],
  commandId: string,
): boolean {
  const by = new Map(mouth.events.map((e) => [e.id, e.commandId]));
  return events.every((e) => e.kind !== 'undone' || by.get(e.undoes) === commandId);
}

/** The clashes with this one: another wrote on its tooth, or on that of what came before it; null: none. */
export function clashedBy(
  clashes: readonly KeptClash[],
  own: Queued,
  { code, teeth }: Told,
): readonly KeptClash[] | null {
  if (code === 'stale_tooth') return withClash(clashes, { teeth, mine: [own] });
  const before = clashes.find((c) => c.mine.some((q) => own.after.includes(q.commandId)));
  if (code !== 'earlier_refused' || !before) return null;
  return withClash(clashes, { teeth: before.teeth, mine: [own] });
}
export const refusalOf = (own: Queued, { code, reason, tooth, teeth }: Told): KeptRefusal => ({
  ...{ commandId: own.commandId, draft: own.draft, code, reason, tooth },
  teeth: teeth.length > 0 ? teeth : own.teeth,
});
/** What the device held, before what was refused here meanwhile. */
export const refusedOf = (
  held: readonly KeptRefusal[],
  here: readonly KeptRefusal[],
): KeptRefusal[] => {
  const told = new Set(here.map((r) => r.commandId));
  return [...held.filter((r) => !told.has(r.commandId)), ...here];
};
export const shownClashes = (
  clashes: readonly KeptClash[],
  server: ServerMouth | null,
): TeethView['clashes'] =>
  clashes.map((c) => ({
    ...c,
    by: server ? writersOf(c, server) : [],
    theirs: server ? theirsOf(c, server) : [],
  }));

/** With what it is of the account: work, or a correction of work; quiet where nobody can be asked. */
export function asWork(own: Queued, mouth: Mouth | null, asks: boolean): Queued {
  const { draft } = own;
  const record =
    draft.kind === 'change' ? mouth?.records.find((r) => r.id === draft.recordId) : undefined;
  const ofWork = record?.values.status === 'done_here';
  if (!ofWork && !isWork(draft)) return own;
  return { ...own, ...(ofWork ? { ofWork } : {}), ...(asks ? {} : { quiet: true }) };
}

/** Of work on no tooth. */
function areaOf(draft: Draft, mouth: Mouth | null): Area | null {
  if (draft.kind === 'add') return draft.parts[0]?.area ?? null;
  const id = recordOf(draft);
  return mouth?.records.find((r) => r.id === id)?.area ?? null;
}
export const askedOf = (
  { commandId, draft, teeth, charges }: Queued,
  { treatments }: Pick<RefusedCommand, 'treatments'>,
  mouth: Mouth | null,
): AskedCharge => ({
  ...{ commandId, draft, teeth },
  area: areaOf(draft, mouth),
  treatments: treatments ?? [],
  again: charges !== undefined,
});

/** What came on the visit's account with this answer, by its command. */
export const chargedIn = (
  applied: Result['applied'],
  sent: ReadonlyMap<string, Queued>,
): (readonly [string, Charged])[] =>
  applied.flatMap(({ commandId, charges }) => {
    const draft = sent.get(commandId)?.draft;
    if (draft === undefined || charges.length === 0) return [];
    return [[commandId, { kind: draft.kind, recordId: recordOf(draft), charges }] as const];
  });

export function stateOf({
  closed,
  clashes,
  queued,
  refused,
  isWaiting,
  savedAt,
}: {
  readonly closed: string | null;
  readonly clashes: number;
  readonly queued: number;
  readonly refused: number;
  readonly isWaiting: boolean;
  readonly savedAt: string | null;
}): TeethState {
  if (closed !== null) return { kind: 'closed', code: closed, count: queued };
  if (clashes > 0) return { kind: 'conflict', count: clashes };
  if (queued > 0) return { kind: isWaiting ? 'waiting' : 'sending', count: queued };
  if (refused > 0) return { kind: 'refused', count: refused };
  return { kind: 'saved', at: savedAt };
}
