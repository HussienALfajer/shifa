// What is written when something is taken on the teeth (slice B-01-05): a record on each of them, or
// the units of a bridge, each with the id it keeps.
import { ITEM_RULES, type Item, type Role, type Surface } from '@shifa/dental-chart';
import type { Draft } from './command.ts';
import type { DentalText } from './text.ts';
import type { Reason } from './use-writing.ts';

type AddDraft = Extract<Draft, { kind: 'add' }>;

export const isOnSurfaces = (item: Item) => ITEM_RULES[item].on === 'surfaces';

const partOf = (tooth: number, role: Role | null) => ({
  recordId: crypto.randomUUID(),
  tooth,
  beside: false,
  area: null,
  role,
});

export const addOf = (
  item: Item,
  teeth: readonly number[],
  { planned, surfaces, reason }: { planned: boolean; surfaces: readonly Surface[]; reason: Reason },
): AddDraft => ({
  kind: 'add',
  item,
  said: {
    ...(planned ? { status: 'planned' as const } : {}),
    ...(isOnSurfaces(item) ? { surfaces } : {}),
    ...reason,
  },
  parts: teeth.map((tooth) => partOf(tooth, null)),
  groupId: null,
  ends: [],
});

export const bridgeOf = (
  units: readonly { tooth: number; role: Role }[],
  planned: boolean,
): AddDraft => ({
  kind: 'add',
  item: 'bridge',
  said: planned ? { status: 'planned' } : {},
  parts: units.map(({ tooth, role }) => partOf(tooth, role)),
  groupId: crypto.randomUUID(),
  ends: [],
});

/** The words of the button that records it after a question. */
export function startAction(name: string, item: Item, planned: boolean, text: DentalText): string {
  if (item !== 'extracted') return text('takeIt', { item: name });
  return text(planned ? 'planOut' : 'recordOut');
}

/** Of a treatment: it can be renewed. */
export const RENEWED: readonly Item[] = ['filling', 'crown', 'root_canal'];

/** One that is being made: its teeth, and what each is in it. */
export interface Bridge {
  readonly span: readonly number[];
  readonly roles: Readonly<Record<number, Role>>;
}
