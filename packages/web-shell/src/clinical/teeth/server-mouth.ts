// The mouth as the server has it (slice B-01-05): the events of what was read and of every answer
// since. Events are never changed nor removed, so what two answers hold is put together by their
// ids, and one that comes late takes nothing away.
import type { Schemas } from '@shifa/api-client-ts';
import {
  type Merge,
  type Mouth,
  mouthOf,
  type Subject,
  type ToothEvent,
} from '@shifa/dental-chart';

export type MouthRead = Schemas['Mouth'];
export type MouthPart = Schemas['MouthPart'];

/** Who wrote an event, and when. */
export interface Fact {
  readonly byName: string | null;
  readonly at: string;
}
export interface VisitFact {
  readonly state: 'draft' | 'signed';
  readonly cancelled: boolean;
}
export interface ServerMouth {
  readonly mouth: Mouth;
  readonly facts: ReadonlyMap<string, Fact>;
  readonly visits: ReadonlyMap<string, VisitFact>;
  /** The places of the events, by id. */
  readonly order: ReadonlyMap<string, number>;
}

interface AnyRecord {
  readonly id: string;
  readonly visitId: string;
  readonly visitState: VisitFact['state'];
  readonly visitCancelled: boolean;
  readonly tooth?: number | null;
  readonly beside?: boolean;
  readonly area?: string | null;
  readonly events: readonly (Schemas['MouthSettlementEvent'] & { readonly values?: unknown })[];
}
const recordsIn = (part: MouthPart): readonly (readonly [Subject, readonly AnyRecord[]])[] => [
  ['tooth', part.records],
  ['note', part.notes],
  ['diagnosis', part.diagnoses],
  ['dentition', part.dentitions],
  ['settled', part.settlements],
];

function eventOf(subject: Subject, record: AnyRecord, event: AnyRecord['events'][number]) {
  const { id, commandId, command, visitId, version, day, kind, end, undoes, values } = event;
  return {
    id,
    commandId,
    command,
    visitId,
    recordId: record.id,
    version,
    day,
    tooth: record.tooth ?? null,
    beside: record.beside ?? false,
    area: record.area ?? null,
    subject,
    kind,
    ...(kind === 'ended' ? { end } : kind === 'undone' ? { undoes } : { values: values ?? {} }),
  } as ToothEvent;
}
const mergeOf = ({ kept, other, lastEventId }: Schemas['MouthMerge']): Merge => ({
  kept: new Set(kept),
  other: new Set(other),
  last: lastEventId,
});

/** What was held and what came, together. */
export function joined(held: ServerMouth | null, part: MouthPart, age: number | null): ServerMouth {
  const order = new Map(held?.order);
  const facts = new Map(held?.facts);
  const visits = new Map(held?.visits);
  const events = new Map(held?.mouth.events.map((e) => [e.id, e]));
  for (const [subject, records] of recordsIn(part)) {
    for (const record of records) {
      visits.set(record.visitId, {
        state: record.visitState,
        cancelled: record.visitCancelled,
      });
      for (const event of record.events) {
        if (!events.has(event.id)) events.set(event.id, eventOf(subject, record, event));
        order.set(event.id, event.order);
        facts.set(event.id, { byName: event.byName, at: event.at });
      }
    }
  }
  const place = (e: ToothEvent) => order.get(e.id) ?? Infinity;
  const all = [...events.values()].toSorted((a, b) => place(a) - place(b));
  const known = held?.mouth.merges ?? [];
  const merges = part.merges.length < known.length ? known : part.merges.map(mergeOf);
  return { mouth: mouthOf(all, age, merges), facts, visits, order };
}

/** Whether more was written on these teeth than is held here, or charts were merged since. */
export const isBehind = ({ mouth }: ServerMouth, part: MouthPart, merges: number) =>
  part.merges.length !== merges ||
  part.versions.some(({ tooth, version }) => version > (mouth.versions.get(tooth) ?? 0));
