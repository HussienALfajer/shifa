// What of a mouth was carried out here (spec B-02b criteria 1, 8): the records «تم اليوم» charges, each
// with the planned ones it was the doing of. Compared before and after a command, what joined them was
// done by it and what left them was taken back, whatever the command was: an undo, a mistake found
// later, another status. One whose plans changed is both.
import { type Mouth, type ToothHeld, unitsWith } from '@shifa/dental-chart';

type Records = Pick<Mouth, 'records'>;
export interface Work {
  readonly record: ToothHeld;
  /** The ids of the planned records it carried out; one that was planned itself is not among them. */
  readonly planned: readonly string[];
}
/** Done here and neither taken back nor a mistake; one replaced years later was done all the same. */
const isDone = ({ values, ended, said }: ToothHeld): boolean =>
  said !== null &&
  values.status === 'done_here' &&
  ended?.how !== 'wrong' &&
  ended?.how !== 'undone';

export function worksIn({ records }: Records): Map<string, Work> {
  const plans = Map.groupBy(
    records.filter((r) => r.ended?.how === 'done'),
    (r) => r.ended?.byRecordId,
  );
  return new Map(
    records.filter(isDone).map((record) => {
      const planned = (plans.get(record.id) ?? []).map((r) => r.id).toSorted();
      return [record.id, { record, planned }];
    }),
  );
}
/** The records a work stands for. */
export const keysOf = ({ record, planned }: Work): string[] => [record.id, ...planned];

export interface WorkChange {
  readonly done: readonly Work[];
  /** Record ids. */
  readonly undone: readonly string[];
}
export function workBetween(before: Records, after: Records): WorkChange {
  const was = worksIn(before);
  const is = worksIn(after);
  const stays = (id: string) => was.get(id)?.planned.join() === is.get(id)?.planned.join();
  return {
    done: [...is.values()].filter(({ record: { id } }) => !stays(id)),
    undone: [...was.keys()].filter((id) => !stays(id)),
  };
}

/** The works that are one thing in the mouth: each alone, or the units of a bridge. */
export function placesOf({ records }: Records, works: readonly Work[]): Work[][] {
  const left = new Map(works.map((w) => [w.record.id, w]));
  return works.flatMap((work) => {
    if (!left.has(work.record.id)) return [];
    const place = unitsWith(records, work.record).flatMap((r) => left.get(r.id) ?? []);
    const all = place.length > 0 ? place : [work];
    for (const { record } of all) left.delete(record.id);
    return [all];
  });
}
