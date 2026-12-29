// A mouth written on by commands, as a visit does, for the tests of the rules.
import {
  type Command,
  type Context,
  type Decision,
  decide,
  type Item,
  type Merge,
  type Mouth,
  mouthOf,
  type Said,
  type Status,
  type Surface,
  standing,
  type ToothEvent,
  type ToothHeld,
  type ToothValues,
} from '../src/index.ts';

export const DAY = '2026-12-28';
type Rest = Partial<Said> & { beside?: boolean; id?: string };
type Bare = Command extends infer C
  ? C extends Command
    ? Omit<C, 'commandId' | 'baseVersions' | 'after' | 'ends'>
    : never
  : never;

export class Chart {
  mouth: Mouth;
  visit = 'visit-1';
  day = DAY;
  today = DAY;
  by: Context['by'] = 'dentist';
  #next = 0;
  readonly #tag: string;

  /** `tag`: of the ids it makes, where two charts are merged. */
  constructor(age: number | null = 40, tag = '') {
    this.mouth = mouthOf([], age);
    this.#tag = tag;
  }
  id(name: string): string {
    this.#next += 1;
    return `${this.#tag}${name}-${String(this.#next)}`;
  }
  /** Another visit, on another day. */
  open(visit: string, day: string): this {
    this.visit = visit;
    this.day = day;
    this.today = day;
    return this;
  }
  /** A command on the mouth as it is, without writing it. */
  ask(command: Bare, rest: Partial<Pick<Command, 'baseVersions' | 'after' | 'ends'>> = {}) {
    return decide(
      this.mouth,
      {
        commandId: this.id('command'),
        baseVersions: this.mouth.versions.size > 0 ? every(this.mouth) : new Map(ZERO),
        after: [],
        ends: [],
        ...rest,
        ...command,
      },
      {
        visit: { id: this.visit, day: this.day },
        today: this.today,
        by: this.by,
        newId: () => this.id('event'),
      },
    );
  }
  /** Written, with all it ends accepted; throws when it is refused. */
  go(command: Bare): this {
    let decided = this.ask(command);
    if ('refused' in decided && decided.refused.code === 'would_end') {
      decided = this.ask(command, { ends: decided.refused.recordIds });
    }
    if ('refused' in decided) throw new Error(JSON.stringify(decided.refused));
    this.mouth = decided.mouth;
    return this;
  }
  /** What it is refused with: the reason of an impossible one, else its code. */
  why(command: Bare, ends: readonly string[] = []): string | undefined {
    return refusal(this.ask(command, { ends }));
  }
  adding(tooth: number, item: Item, rest: Rest = {}): Bare {
    const { beside = false, id, ...said } = rest;
    const part = { recordId: id ?? this.id(item), tooth, beside, area: null, role: null };
    return { kind: 'add', item, said, parts: [part], groupId: null };
  }
  add(tooth: number, item: Item, rest: Rest = {}): this {
    return this.go(this.adding(tooth, item, rest));
  }
  caries(tooth: number, surfaces: readonly Surface[] = ['O'], rest: Rest = {}): this {
    return this.add(tooth, 'caries', { surfaces, ...rest });
  }
  plan(tooth: number, item: Item, rest: Rest = {}): this {
    const why = item === 'extracted' ? { reason: 'impaction' } : {};
    return this.add(tooth, item, { status: 'planned', ...why, ...rest });
  }
  bridging(
    units: readonly (readonly [number, 'abutment' | 'pontic' | 'cantilever'])[],
    status: Status = 'planned',
    group = 'bridge',
  ): Bare {
    const groupId = this.id(group);
    const parts = units.map(([tooth, role]) => ({
      recordId: this.id('unit'),
      tooth,
      beside: false,
      area: null,
      role,
    }));
    return { kind: 'add', item: 'bridge', said: { status }, parts, groupId };
  }
  /** What stands on a tooth: `planned filling O`. */
  lines(tooth: number): string[] {
    return standing(this.mouth.records)
      .filter((r) => r.tooth === tooth)
      .map((r) => line(r.values))
      .toSorted();
  }
  /** The last record of an item on a tooth, whether it stands or not. */
  record(tooth: number | null, item: Item): ToothHeld {
    const found = this.mouth.records.findLast((r) => r.tooth === tooth && r.values.item === item);
    if (!found) throw new Error(`no ${item} on ${String(tooth)}`);
    return found;
  }
  on(kind: 'remove' | 'undo', tooth: number | null, item: Item): this {
    return this.go({ kind, recordId: this.record(tooth, item).id });
  }
  done(tooth: number, item: Item, doneOn: string | null = null): this {
    return this.go(this.doing(tooth, item, doneOn));
  }
  doing(tooth: number, item: Item, doneOn: string | null = null): Bare {
    return { kind: 'mark_done', recordId: this.record(tooth, item).id, doneOn };
  }
  wrong(tooth: number, item: Item): this {
    const { id: recordId } = this.record(tooth, item);
    return this.go({ kind: 'mark_wrong', recordId, reason: 'السن المقصود غيره' });
  }
}
const ZERO: readonly (readonly [number, number])[] = Array.from({ length: 90 }, (_, n) => [n, 0]);
export const every = (mouth: Mouth) => new Map([...ZERO, ...mouth.versions]);
export const refusal = (decided: Decision): string | undefined => {
  if (!('refused' in decided)) return undefined;
  return decided.refused.code === 'impossible' ? decided.refused.reason : decided.refused.code;
};
export const line = (v: ToothValues) =>
  [v.status === 'planned' ? 'planned' : '', v.item, v.surfaces.join('')]
    .filter((w) => w !== '')
    .join(' ');

const visitsOf = (events: readonly ToothEvent[]) => new Set(events.map((e) => e.visitId));
let made = 0;
/** `other` into `keep`; the events in the order of their days, as the server has them. */
export function merge(keep: Chart, other: Chart, age: number | null = 40): Chart {
  made += 1;
  const all = [...keep.mouth.events, ...other.mouth.events];
  const events = all.toSorted((a, b) => a.day.localeCompare(b.day));
  const now: Merge = {
    kept: visitsOf(keep.mouth.events),
    other: visitsOf(other.mouth.events),
    last: events.at(-1)?.id ?? '',
  };
  const c = new Chart(age, `m${String(made)}-`).open('now', '2026-12-28');
  c.mouth = mouthOf(events, age, [...keep.mouth.merges, ...other.mouth.merges, now]);
  return c;
}
