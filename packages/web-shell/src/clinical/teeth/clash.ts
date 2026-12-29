// Two people on one tooth (slice B-01-05; spec B-01a criterion 20): the server kept what came first,
// and nothing of the other's was written. What each answer would write is decided here on the mouth
// as it is now, so an answer that cannot be is not offered.
import { type Mouth, type ToothEvent, versionKey } from '@shifa/dental-chart';
import { type Draft, decideHere, madeBy, type Queued, type Writer } from './command.ts';
import type { ServerMouth } from './server-mouth.ts';

/** As it is kept: what was refused, in its order. */
export interface KeptClash {
  readonly teeth: readonly number[];
  readonly mine: readonly Queued[];
}
export type Keep = 'both' | 'mine' | 'theirs';
export interface Choices {
  readonly both: boolean;
  readonly mine: boolean;
  /** `kept`: mine is written and taken off, so it stays to be read; `dropped`: it cannot be. */
  readonly theirs: 'kept' | 'dropped';
}
export interface Step {
  readonly commandId: string;
  readonly draft: Draft;
  readonly teeth: readonly number[];
  readonly deviceTime?: string;
  /** What the person recorded, not what taking off the other's took. */
  readonly isMine: boolean;
}

/** `clash` with those it shares a tooth with: one choice for all of them. */
export function withClash(all: readonly KeptClash[], clash: KeptClash): readonly KeptClash[] {
  const shares = (c: KeptClash) => c.teeth.some((n) => clash.teeth.includes(n));
  const joins = all.filter(shares);
  const known = new Set(joins.flatMap((c) => c.mine.map((q) => q.commandId)));
  const mine = [
    ...joins.flatMap((c) => c.mine),
    ...clash.mine.filter((q) => !known.has(q.commandId)),
  ];
  const teeth = [...new Set([...joins.flatMap((c) => c.teeth), ...clash.teeth])];
  return [...all.filter((c) => !shares(c)), { teeth, mine }];
}

/** What the others wrote on these teeth since mine was made. */
export function theirsOf({ teeth, mine }: KeptClash, { mouth }: ServerMouth): ToothEvent[] {
  const own = new Set(mine.flatMap((q) => [q.commandId, ...q.after]));
  return teeth.flatMap((tooth) => {
    const bases = mine.flatMap((q) => q.base.flatMap(([n, v]) => (n === tooth ? [v] : [])));
    const since = Math.min(...bases, Infinity);
    return mouth.events
      .filter((e) => versionKey(e) === tooth)
      .slice(Number.isFinite(since) ? since : 0)
      .filter((e) => !own.has(e.commandId));
  });
}
export const writersOf = (clash: KeptClash, server: ServerMouth): (string | null)[] => [
  ...new Set(theirsOf(clash, server).map((e) => server.facts.get(e.id)?.byName ?? null)),
];

class Trial {
  readonly steps: Step[] = [];
  /** What a step ended beside what it is about. */
  readonly ended = new Set<string>();
  readonly #writer: Writer;
  mouth: Mouth;
  constructor(mouth: Mouth, writer: Writer) {
    this.mouth = mouth;
    this.#writer = writer;
  }
  /** False where the rules refuse it. What it ends is what it ends now. */
  add(draft: Draft, isMine: boolean, deviceTime?: string): boolean {
    const commandId = crypto.randomUUID();
    let own = { ...draft, ends: [] as readonly string[] };
    let decided = decideHere(this.mouth, own, commandId, this.#writer);
    if ('refused' in decided && decided.refused.code === 'would_end') {
      own = { ...own, ends: decided.refused.recordIds };
      decided = decideHere(this.mouth, own, commandId, this.#writer);
    }
    if ('refused' in decided) return false;
    for (const e of decided.events) if (e.kind === 'ended') this.ended.add(e.recordId);
    const { teeth } = decided;
    this.steps.push({
      commandId,
      draft: own,
      teeth,
      isMine,
      ...(deviceTime ? { deviceTime } : {}),
    });
    this.mouth = decided.mouth;
    return true;
  }
}

const standsIn = (mouth: Mouth, id: string) =>
  [...mouth.records, ...mouth.notes, ...mouth.diagnoses].some(
    (r) => r.id === id && r.ended === null,
  );

/** Theirs off the tooth, the last first; false where it is no longer to be taken off. */
function takeOff(
  trial: Trial,
  theirs: readonly ToothEvent[],
  { visitId }: Writer,
  reason: string,
): boolean {
  let count = 0;
  for (const events of [...Map.groupBy(theirs, (e) => e.commandId).values()].toReversed()) {
    const added = events.filter((e) => e.kind === 'added');
    const isHere = events.some((e) => e.visitId === visitId);
    if (added.length === 0) {
      // What ended by it comes back with it.
      const first = events.find((e) => e.kind !== 'ended' || e.end.byRecordId === null);
      if (!first) continue;
      if (!isHere || !trial.add({ kind: 'undo', recordId: first.recordId, ends: [] }, false))
        return false;
      count += 1;
    }
    for (const { recordId } of added) {
      // Gone already: by another, or with the rest of its bridge.
      if (!standsIn(trial.mouth, recordId)) continue;
      const draft: Draft = isHere
        ? { kind: 'set_aside', recordId, ends: [] }
        : { kind: 'mark_wrong', recordId, reason, ends: [] };
      if (!trial.add(draft, false)) return false;
      count += 1;
    }
  }
  return count > 0;
}

/** What `keep` would write, or null where it cannot be; `why`: the reason of what is taken off. */
export function stepsOf(
  clash: KeptClash,
  keep: Keep,
  { mouth, server, writer }: { mouth: Mouth; server: ServerMouth; writer: Writer },
  why: string,
): { steps: readonly Step[]; ended: readonly string[] } | null {
  const trial = new Trial(mouth, writer);
  if (keep === 'mine' && !takeOff(trial, theirsOf(clash, server), writer, why)) return null;
  const known = new Set(mouth.events.map((e) => e.recordId));
  const made = new Set(
    clash.mine.flatMap((q) => (q.draft.kind === 'settle' ? [] : madeBy(q.draft))),
  );
  for (const id of known) made.delete(id);
  const again = (q: Queued) => trial.add(q.draft, true, q.deviceTime);
  if (keep !== 'theirs') {
    return clash.mine.every(again) ? { steps: trial.steps, ended: [...trial.ended] } : null;
  }
  // Of mine only what is a record of its own: it is written, and taken off again.
  const own = clash.mine.filter(({ draft }) =>
    [...madeBy(draft), ...('recordId' in draft ? [draft.recordId] : [])].some((id) => made.has(id)),
  );
  if (own.length === 0 || !own.every(again)) return null;
  for (const recordId of [...made].toReversed()) {
    if (!standsIn(trial.mouth, recordId)) continue;
    if (!trial.add({ kind: 'set_aside', recordId, ends: [] }, false)) return null;
  }
  return { steps: trial.steps.map((s) => ({ ...s, isMine: false })), ended: [] };
}
