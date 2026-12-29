// The mouth as signed visits made it (slice B-01-06, decision 12): what the patient is sent. A visit
// that is still a draft may yet be corrected, so what it wrote is left out, and what it ended stands.
import { isValue, type ToothEvent } from './events.ts';
import { type Mouth, mouthOf } from './mouth.ts';

export function mouthOfVisits<E extends ToothEvent>(
  mouth: Mouth<E>,
  isSigned: (visitId: string) => boolean,
): Mouth<E> {
  // What a signed visit said of a record that a draft had added starts it.
  const started = new Set<string>();
  const events = mouth.events.flatMap((e): E[] => {
    if (!isSigned(e.visitId)) return [];
    if (!isValue(e) || started.has(e.recordId)) return [e];
    started.add(e.recordId);
    return [{ ...e, kind: 'added' }];
  });
  return mouthOf(events, mouth.age, mouth.merges);
}
