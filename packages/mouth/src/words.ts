// What is said of a tooth, a surface and a record, from the texts of the namespace `dental`
// (@shifa/i18n). The drawings take ready words, so this is for whoever shows them.
import { type Item, isUpper, type Surface } from '@shifa/dental-chart';
import { isFront, type Recorded, recordsOn, type Sign, type Tone } from './marks.ts';

/** A translator bound to `dental`: `t` of react-i18next fits. */
export type Say = (key: string, values?: Record<string, string>) => string;

const SIDE = {
  M: () => 'mesial',
  D: () => 'distal',
  O: (n) => (isFront(n) ? 'incisal' : 'occlusal'),
  B: (n) => (isFront(n) ? 'labial' : 'buccal'),
  L: (n) => (isUpper(n) ? 'palatal' : 'lingual'),
  V: () => 'cervical',
} as const satisfies Record<Surface, (n: number) => string>;

export const toothName = (say: Say, n: number) => say(`tooth${String(n)}`);
export const surfaceName = (say: Say, n: number, s: Surface) => say(`surface_${SIDE[s](n)}`);
/** The same side in plain words, beside the dentist's own. */
export const plainSurface = (say: Say, n: number, s: Surface) => say(`plain_${SIDE[s](n)}`);
/** As the plan says it, an extraction is a thing to do and not a state. */
export const itemName = (say: Say, item: Item, planned: boolean) =>
  say(planned && item === 'extracted' ? 'extraction' : `item_${item}`);

/** What a mark and a sign mean, for the legend. */
export const toneName = (say: Say, tone: Tone) => say(`mark_${tone}`);
export const signName = (say: Say, sign: Sign['sign']) =>
  sign === 'note' ? say('note') : itemName(say, sign, false);

const list = (words: readonly string[]) => words.join('، ');

function told(say: Say, n: number, { item, status, surfaces, role }: Recorded['values']): string {
  const planned = status === 'planned';
  const name = item === 'bridge' && role !== null ? say(role) : itemName(say, item, planned);
  const where =
    surfaces.length > 0
      ? say('on', { item: name, surfaces: surfaces.map((s) => surfaceName(say, n, s)).join(' و') })
      : name;
  return planned ? say('planned', { item: where }) : where;
}
/** The name of a tooth's button: which tooth it is and everything it has. `noted`: the teeth with a
 * note, as `signsOf` takes them. */
export const toothLabel = (
  say: Say,
  n: number,
  records: readonly Recorded[],
  noted: readonly number[] = [],
) =>
  list([
    say('tooth', { number: String(n), name: toothName(say, n) }),
    ...new Set(recordsOn(records, n).map((r) => told(say, n, r.values))),
    ...(noted.includes(n) ? [say('note')] : []),
  ]);

/** The words that lie on the sheet itself. */
export interface MouthWords {
  readonly mouth: string;
  readonly right: string;
  readonly left: string;
  readonly upper: string;
  readonly lower: string;
  readonly building: string;
}
export const mouthWords = (say: Say): MouthWords => ({
  mouth: say('mouth'),
  right: say('mouthRight'),
  left: say('mouthLeft'),
  upper: say('mouthUpper'),
  lower: say('mouthLower'),
  building: say('mouthBuilding'),
});
