// The mouth as signed visits made it (slice B-01-06, decision 12): what the patient is sent. A visit
// that is still a draft may yet be corrected, so what it wrote is left out, and what it ended stands,
// unless something signed on the tooth since would have ended it too.
import { type End, endsOf, type Unit } from './ends.ts';
import { inForce, isValue, type ToothEvent, versionsOf } from './events.ts';
import { isBridge, type Merge, type Mouth, mouthOf, standing, type ToothHeld } from './mouth.ts';
import { afterIn, orderOf } from './order.ts';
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

/** Each merge as of the last event before it that is left; none: nothing is from two charts. */
function mergesIn(mouth: Mouth, left: ReadonlySet<string>): Merge[] {
  const order = orderOf(mouth.events);
  return mouth.merges.flatMap((merge) => {
    const before = mouth.events.slice(0, (order.get(merge.last) ?? -1) + 1);
    const last = before.findLast((e) => left.has(e.id));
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
  const taken = new Set<string>();
  return [...units.values()].flatMap((own) =>
    endsOf(mouth.records, own.map(unitOf), (id, r, surface) =>
      isAfter(id, known.get(r.id) ?? r, surface),
    ).filter(({ record, surfaces }) => {
      const key = `${record.id} ${String(surfaces)}`;
      if (!records.has(record.id) || taken.has(key)) return false;
      taken.add(key);
      return true;
    }),
  );
}

const placeOf = (at: { tooth: number | null; beside: boolean }) =>
  `${String(at.tooth)} ${String(at.beside)}`;

const DRAFTED = 100_000;
/**
 * What was looked at: the signed events of each tooth, and beside them the ends drafts wrote where
 * there are any, since the copy may turn on those. Signing a draft, or an end more, is another number.
 */
function seenVersions(
  mouth: Mouth,
  isSigned: (visitId: string) => boolean,
): ReadonlyMap<number, number> {
  const signed = versionsOf(mouth.events.filter((e) => isSigned(e.visitId)));
  const ends = versionsOf(
    mouth.events.filter((e) => !isSigned(e.visitId) && (e.kind === 'ended' || e.kind === 'undone')),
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
  const kept = inForce(mouth.events);
  const drafted: readonly ToothEvent[] = mouth.events.filter((e) => !isSigned(e.visitId));
  if (drafted.length === 0) return mouth;
  const make = (events: readonly E[]) =>
    mouthOf(events, mouth.age, mergesIn(mouth, new Set(events.map((e) => e.id))));
  const signed = make(writtenBy(mouth.events, (e) => isSigned(e.visitId)));

  // Signed on what a draft had made of the tooth: a bridge over the one it took out.
  const known = conflicts(mouth.records, mouth.teeth);
  const odd = [...conflicts(signed.records, signed.teeth).keys()].filter((key) => !known.has(key));
  const inOdd = signed.records.filter((r) => odd.some((key) => key.startsWith(`${r.id}:`)));
  const oddIds = new Set(inOdd.map((r) => r.id));
  const places = new Set(inOdd.map(placeOf));
  const ends = drafted.flatMap((e) => (e.kind === 'ended' && kept.has(e.id) ? [e] : []));
  // What a draft says was never there counts for the record in the way alone.
  const rests = new Set(
    ends
      .filter((e) => (e.end.how === 'wrong' ? oddIds.has(e.recordId) : places.has(placeOf(e))))
      .map((e) => e.id),
  );
  const now =
    rests.size === 0
      ? signed
      : make(writtenBy(mouth.events, (e) => isSigned(e.visitId) || rests.has(e.id)));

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
  const all = more.length === 0 ? now : make([...now.events, ...more]);
  return { ...all, versions: seenVersions(mouth, isSigned) };
}
