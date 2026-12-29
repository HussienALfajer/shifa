// The mouth as the contract answers it (the B-01 screen contract's `Mouth` and `ToothRecord`; slice
// B-01-02): every record with its events, what stands of it, and what the member may do with it in
// the visit they have open.
import type {
  MouthMerge,
  MouthPart,
  MouthWriting,
  ToothVersion as Version,
  MouthDentition as ViewDentition,
  ToothDiagnosis as ViewDiagnosis,
  ToothNote as ViewNote,
  ToothRecord as ViewRecord,
  MouthSettlement as ViewSettlement,
} from '@shifa/contracts';
import {
  allowedOn,
  DETAILS,
  type Detail,
  EXTRACTION_REASONS,
  type ExtractionReason,
  type Held,
  type Mouth,
  questionsOf,
  type Subject,
  type ToothValues,
} from '@shifa/dental-chart';
import type { StoredEvent, VisitMark } from './teeth-store.ts';

/** What the records are shown with. */
export interface MouthFacts {
  readonly visits: ReadonlyMap<string, VisitMark>;
  /** The members' names by user; one who left the clinic has none. */
  readonly names: ReadonlyMap<string, string>;
  /** The place of each event among all of the mouth's. */
  readonly order: ReadonlyMap<string, number>;
  readonly writing: MouthWriting | null;
}
type Stored<S extends Subject> = Held<S, StoredEvent>;

const detailOf = (key: string | null): Detail | null => DETAILS.find((d) => d === key) ?? null;
const reasonOf = (key: string | null): ExtractionReason | null =>
  EXTRACTION_REASONS.find((r) => r === key) ?? null;
const valuesOf = (values: ToothValues) => ({
  ...values,
  surfaces: [...values.surfaces],
  detail: detailOf(values.detail),
  reason: reasonOf(values.reason),
});

function eventView(event: StoredEvent, { names, order }: MouthFacts) {
  return {
    id: event.id,
    order: order.get(event.id) ?? 0,
    commandId: event.commandId,
    command: event.command,
    visitId: event.visitId,
    version: event.version,
    kind: event.kind,
    day: event.day,
    at: event.writtenAt.toISOString(),
    byName: names.get(event.writtenBy) ?? null,
    end:
      event.kind === 'ended'
        ? { ...event.end, surfaces: event.end.surfaces && [...event.end.surfaces] }
        : null,
    undoes: event.kind === 'undone' ? event.undoes : null,
  };
}

/** What every kind of record is shown with. */
function recordView(record: Stored<Subject>, facts: MouthFacts) {
  const [first] = record.events;
  if (!first) throw new Error('a record without its first event');
  const { ended } = record;
  const ending = ended && record.events.find((e) => e.id === ended.eventId);
  const mark = facts.visits.get(record.visitId);
  const { writing } = facts;
  return {
    id: record.id,
    version: record.version,
    since: record.since,
    recordedAt: first.writtenAt.toISOString(),
    recordedByName: facts.names.get(first.writtenBy) ?? null,
    visitId: record.visitId,
    visitState: mark?.state ?? ('draft' as const),
    visitCancelled: mark?.cancelled ?? false,
    ended: ended && {
      how: ended.how,
      on: ended.on,
      byName: facts.names.get(ending?.writtenBy ?? '') ?? null,
      reason: ended.reason,
      byRecordId: ended.byRecordId,
    },
    allowed: writing ? allowedOn(record, writing) : [],
  };
}

const said = (event: StoredEvent) => ('values' in event ? event : null);

const toothView = (r: Stored<'tooth'>, facts: MouthFacts): ViewRecord => ({
  ...recordView(r, facts),
  ...valuesOf(r.values),
  tooth: r.tooth,
  beside: r.beside,
  area: r.area,
  events: r.events.map((e) => {
    const own = said(e);
    const values = own?.subject === 'tooth' ? valuesOf(own.values) : null;
    return { ...eventView(e, facts), values };
  }),
});
const noteView = (r: Stored<'note'>, facts: MouthFacts): ViewNote => ({
  ...recordView(r, facts),
  ...r.values,
  tooth: r.tooth ?? 0,
  events: r.events.map((e) => {
    const own = said(e);
    return { ...eventView(e, facts), values: own?.subject === 'note' ? own.values : null };
  }),
});
const diagnosisView = (r: Stored<'diagnosis'>, facts: MouthFacts): ViewDiagnosis => ({
  ...recordView(r, facts),
  ...r.values,
  tooth: r.tooth ?? 0,
  events: r.events.map((e) => {
    const own = said(e);
    return { ...eventView(e, facts), values: own?.subject === 'diagnosis' ? own.values : null };
  }),
});
const dentitionView = (r: Stored<'dentition'>, facts: MouthFacts): ViewDentition => {
  const plain = (v: Stored<'dentition'>['values']) => ({ ...v, milkTeeth: [...v.milkTeeth] });
  return {
    ...recordView(r, facts),
    ...plain(r.values),
    events: r.events.map((e) => {
      const own = said(e);
      const values = own?.subject === 'dentition' ? plain(own.values) : null;
      return { ...eventView(e, facts), values };
    }),
  };
};

const settlementView = (r: Stored<'settled'>, facts: MouthFacts): ViewSettlement => ({
  ...recordView(r, facts),
  tooth: r.tooth,
  events: r.events.map((e) => eventView(e, facts)),
});

/** The merges by what the answer holds: a record taken off again leaves none of its events there. */
function mergesView(mouth: Mouth<StoredEvent>, { order }: MouthFacts): MouthMerge[] {
  const placeOf = (id: string) => order.get(id) ?? -1;
  const told = allRecords(mouth)
    .flatMap((r) => r.events.map((e) => e.id))
    .toSorted((a, b) => placeOf(a) - placeOf(b));
  return mouth.merges.flatMap(({ kept, other, last }) => {
    const lastEventId = told.findLast((id) => placeOf(id) <= placeOf(last));
    return lastEventId ? [{ kept: [...kept], other: [...other], lastEventId }] : [];
  });
}

export const orderOf = (events: readonly StoredEvent[]) =>
  new Map(events.map((e, i) => [e.id, i] as const));

/** Every user the records name. */
export const authorsOf = (events: readonly StoredEvent[]) => [
  ...new Set(events.map((e) => e.writtenBy)),
];

/**
 * The mouth, or the records `shown` takes of it and the versions of the teeth `teeth` names. What
 * merged charts disagree on is always told whole: an answer about one tooth may settle another.
 */
export function mouthPart(
  mouth: Mouth<StoredEvent>,
  facts: MouthFacts,
  shown: (record: Stored<Subject>) => boolean = () => true,
  teeth: ReadonlySet<number> | null = null,
): MouthPart {
  const versions: Version[] = teeth
    ? [...teeth].map((tooth) => ({ tooth, version: mouth.versions.get(tooth) ?? 0 }))
    : [...mouth.versions].map(([tooth, version]) => ({ tooth, version }));
  return {
    dentition: mouth.teeth.dentition,
    milkTeeth: [...mouth.teeth.milkTeeth],
    dentitionBy: mouth.teethBy,
    records: mouth.records.filter(shown).map((r) => toothView(r, facts)),
    notes: mouth.notes.filter(shown).map((r) => noteView(r, facts)),
    diagnoses: mouth.diagnoses.filter(shown).map((r) => diagnosisView(r, facts)),
    dentitions: mouth.dentitions.filter(shown).map((r) => dentitionView(r, facts)),
    settlements: mouth.settlements.filter(shown).map((r) => settlementView(r, facts)),
    merges: mergesView(mouth, facts),
    settle: questionsOf(mouth)
      .filter((q) => !q.same)
      .map(({ tooth, charts }) => ({ tooth, charts: charts.map((c) => [...c]) })),
    versions: versions.sort((a, b) => a.tooth - b.tooth),
  };
}
/** All the records of a mouth, whatever they are of. */
export const allRecords = (mouth: Mouth<StoredEvent>): Stored<Subject>[] => [
  ...mouth.records,
  ...mouth.notes,
  ...mouth.diagnoses,
  ...mouth.dentitions,
  ...mouth.settlements,
];
