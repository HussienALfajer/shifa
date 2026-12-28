// The mouth as it was at the end of a calendar day (spec B-01b criterion 2), with what was known
// then: a treatment counts from the day it was done, and what was recorded by mistake is not drawn.
import { inForce, isValue, isWaiting, type ToothEvent } from './events.ts';
import { type Mouth, mouthOf } from './mouth.ts';
import { retaken } from './order.ts';

/** `ageOn`: the patient's age on that day; null where it is not known. */
export function mouthOn<E extends ToothEvent>(
  mouth: Mouth<E>,
  day: string,
  age: number | null = mouth.age,
): Mouth<E> {
  const kept = inForce(mouth.events);
  const wrong = new Set(
    mouth.events.flatMap((e) =>
      kept.has(e.id) && e.kind === 'ended' && e.end.how === 'wrong' ? [e.recordId] : [],
    ),
  );
  // What a later change of a plan took back was still so.
  const later = mouth.events.filter((e) => kept.has(e.id) && e.kind === 'changed' && e.day > day);
  const still = new Set(later.flatMap((e) => retaken(mouth.events, e)).map((e) => e.id));
  const known = mouth.events.filter(
    (e) => (kept.has(e.id) || still.has(e.id)) && e.kind !== 'undone' && !wrong.has(e.recordId),
  );
  // A treatment counts from the day last said of it, as it was last said.
  const final = new Map(known.filter(isValue).map((e) => [e.recordId, e.id]));
  const said = (e: E) =>
    !isValue(e) || e.subject !== 'tooth' || isWaiting(e) || final.get(e.recordId) === e.id;
  // Done before it was planned here: it starts with what it was when done.
  const started = new Set<string>();
  const events = known.flatMap((e): E[] => {
    if (e.day > day || !said(e)) return [];
    if (!isValue(e) || started.has(e.recordId)) return started.has(e.recordId) ? [e] : [];
    started.add(e.recordId);
    return [{ ...e, kind: 'added' }];
  });
  return mouthOf(events, age);
}
