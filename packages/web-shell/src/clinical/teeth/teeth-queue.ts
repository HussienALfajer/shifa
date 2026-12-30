// What waits to be sent and what was asked about it, worked out apart from the saver that holds it
// (slices B-01-05 and B-02-08; `teeth-saver.ts`).
import type { Schemas } from '@shifa/api-client-ts';
import type { Mouth, ToothEvent } from '@shifa/dental-chart';
import { type KeptClash, theirsOf, withClash, writersOf } from './clash.ts';
import { isWork, type Queued, recordOf, sharesTooth } from './command.ts';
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
    .map((q): Queued => (isWork(q.draft) ? { ...q, quiet: true } : q));
  const since = queue.map((q) => {
    if (sent.has(q.commandId)) return q;
    const ids = before.filter((b) => sharesTooth(b, q.teeth)).map((b) => b.commandId);
    return { ...q, after: [...ids, ...q.after] };
  });
  return { before, since };
}

/** It is not recorded after all: nothing waits for it. */
export const withoutCommand = (queue: readonly Queued[], commandId: string): readonly Queued[] =>
  queue
    .filter((q) => q.commandId !== commandId)
    .map((q) => ({ ...q, after: q.after.filter((id) => id !== commandId) }));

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
export const shownClashes = (
  clashes: readonly KeptClash[],
  server: ServerMouth | null,
): TeethView['clashes'] =>
  clashes.map((c) => ({
    ...c,
    by: server ? writersOf(c, server) : [],
    theirs: server ? theirsOf(c, server) : [],
  }));

export const askedOf = (
  { commandId, draft, teeth, charges }: Queued,
  { treatments }: Pick<RefusedCommand, 'treatments'>,
): AskedCharge => ({
  ...{ commandId, draft, teeth },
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
