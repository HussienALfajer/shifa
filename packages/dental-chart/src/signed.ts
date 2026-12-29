// The mouth as signed visits made it (slice B-01-06, decision 12): what the patient is sent. A visit
// that is still a draft may yet be corrected, so what it wrote is left out, and what it ended stands,
// unless something signed on the tooth since would have ended it too.
import { type End, endsOf, type Unit } from './ends.ts';
import { inForce, isValue, type ToothEvent, versionsOf } from './events.ts';
import { isBridge, type Merge, type Mouth, mouthOf, standing, type ToothHeld } from './mouth.ts';
import { afterIn, orderOf } from './order.ts';
import { apartIn, mergeProblems } from './questions.ts';
import { conflicts } from './refuse.ts';

/** What these visits wrote; a record that another one had added starts where they first wrote on it. */
function writtenBy<E extends ToothEvent>(events: readonly E[], isOurs: (e: E) => boolean): E[] {
  const started = new Set<string>();
  const ours = events.filter(isOurs);
  const first = new Map<string, E>();
  for (const e of ours) if (isValue(e) && !first.has(e.recordId)) first.set(e.recordId, e);
  return ours.flatMap((e): E[] => {
    const start = first.get(e.recordId);
    if (start === undefined) return [e];
    if (started.has(e.recordId)) return e === start ? [] : [e];
    started.add(e.recordId);
    // What ended a part of it, or was taken back, before it was next said still counts.
    const added: E = { ...start, kind: 'added' };
    return e === start ? [added] : [added, e];
  });
}

/** Each merge as of the last of `events` that was there before it; none: nothing is from two charts. */
function mergesIn(mouth: Mouth, events: readonly ToothEvent[]): Merge[] {
  const order = orderOf(mouth.events);
  return mouth.merges.flatMap((merge) => {
    const before = mouth.events.slice(0, (order.get(merge.last) ?? -1) + 1);
    const old = new Set(before.map((e) => e.id));
    const last = events.findLast((e) => old.has(e.id));
    return last ? [{ ...merge, last: last.id }] : [];
  });
}

const unitOf = ({ id, tooth, beside, area, values, since }: ToothHeld): Unit => ({
  ...{ id, tooth, beside, area, values },
  day: since,
});
/** What stands of `records` and something in `mouth` written after it would have ended. */
function endedSince(whole: Mouth, mouth: Mouth, records: ReadonlySet<string>): End[] {
  const known = new Map(whole.records.map((r) => [r.id, r]));
  const isAfter = afterIn(orderOf(whole.events), whole.records);
  const units = Map.groupBy(standing(mouth.records), (r) =>
    isBridge(r.values) ? (r.values.groupId ?? r.id) : r.id,
  );
  // What another chart wrote ends nothing here: the dentist is asked.
  const isApart = apartIn(whole);
  const taken = new Set<string>();
  return [...units.values()].flatMap((own) =>
    endsOf(mouth.records, own.map(unitOf), (id, r, surface) =>
      isAfter(id, known.get(r.id) ?? r, surface),
    ).filter(({ record, by, surfaces }) => {
      const key = `${record.id} ${String(surfaces)}`;
      const other = known.get(by);
      if (!records.has(record.id) || taken.has(key)) return false;
      if (other && isApart(record, other)) return false;
      taken.add(key);
      return true;
    }),
  );
}

const DRAFTED = 100_000;
/**
 * What was looked at: the signed events of each tooth, and beside them the ends drafts wrote and the
 * teeth they named where there are any, since the copy may turn on those. Signing a draft, or an end more, is another number.
 */
function seenVersions(
  mouth: Mouth,
  isSigned: (visitId: string) => boolean,
): ReadonlyMap<number, number> {
  const signed = versionsOf(mouth.events.filter((e) => isSigned(e.visitId)));
  const ends = versionsOf(
    mouth.events.filter((e) => !isSigned(e.visitId) && (!isValue(e) || e.subject === 'dentition')),
  );
  return new Map(
    [...new Set([...signed.keys(), ...ends.keys()])].map((tooth) => [
      tooth,
      (signed.get(tooth) ?? 0) + DRAFTED * (ends.get(tooth) ?? 0),
    ]),
  );
}

export function mouthOfVisits<E extends ToothEvent>(
  mouth: Mouth<E>,
  isSigned: (visitId: string) => boolean,
): Mouth<E> {
  const drafted: readonly ToothEvent[] = mouth.events.filter((e) => !isSigned(e.visitId));
  if (drafted.length === 0) return mouth;
  const kept = inForce(mouth.events);
  const ends = drafted.flatMap((e) => (e.kind === 'ended' && kept.has(e.id) ? [e] : []));
  /** The signed events, and of the drafts the ends these commands wrote, whole, or the teeth. */
  const withDrafts = (commands: ReadonlySet<string>) => {
    const rests = new Set(
      drafted.flatMap((e) =>
        kept.has(e.id) && commands.has(e.commandId) && (!isValue(e) || e.subject === 'dentition')
          ? [e.id]
          : [],
      ),
    );
    const events = writtenBy(mouth.events, (e) => isSigned(e.visitId) || rests.has(e.id));
    return mouthOf(events, mouth.age, mergesIn(mouth, events));
  };

  // Signed on what a draft had made of the tooth: a bridge over the one it took out. What merged
  // charts disagree on is no such thing: it is asked.
  const signed = withDrafts(new Set());
  const known = conflicts(mouth.records, mouth.teeth);
  const asked = mergeProblems(signed);
  const oddIn = (of: Mouth) =>
    new Map(
      [...conflicts(of.records, of.teeth)].filter(([key]) => !known.has(key) && !asked.has(key)),
    );
  const odd = [...oddIn(signed).values()];
  const teeth = new Set(odd.map((problem) => problem.tooth));
  const isLost = odd.some((problem) => problem.reason === 'recorded_tooth_lost');
  const commands = new Set([
    ...ends.filter((e) => teeth.has(e.tooth)).map((e) => e.commandId),
    ...drafted.filter((e) => isLost && e.subject === 'dentition').map((e) => e.commandId),
  ]);
  let now = withDrafts(commands);
  // A mistake that a draft names, and that nothing signed turns on, is the draft's alone.
  const mistakes = new Set(ends.filter((e) => e.end.how === 'wrong').map((e) => e.commandId));
  for (const id of [...commands].filter((c) => mistakes.has(c))) {
    const without = withDrafts(new Set([...commands].filter((c) => c !== id)));
    const had = oddIn(now);
    if ([...oddIn(without).keys()].every((key) => had.has(key))) {
      commands.delete(id);
      now = without;
    }
  }

  const given = new Set(ends.map((e) => e.recordId));
  const byId = new Map(now.records.map((r) => [r.id, r]));
  const more = endedSince(mouth, now, given).flatMap(({ record, by, how, surfaces }): E[] => {
    const said = byId.get(by)?.said;
    if (!said) return [];
    const { tooth, beside, area } = record;
    const end = { how, reason: null, surfaces, byRecordId: by };
    const own = { id: `${said.id}:${record.id}`, recordId: record.id, subject: 'tooth' };
    return [{ ...said, ...own, tooth, beside, area, kind: 'ended', end } as unknown as E];
  });
  const events = [...now.events, ...more];
  const all = more.length === 0 ? now : mouthOf(events, mouth.age, mergesIn(mouth, events));
  return { ...all, versions: seenVersions(mouth, isSigned) };
}
