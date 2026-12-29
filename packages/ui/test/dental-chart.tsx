// A mouth with its card, picker and legend, as a visit will put them together: for the stories and
// the tests of the dental components (slice B-01-04). Synthetic records only.
import {
  ITEMS,
  type Item,
  type Role,
  type Status,
  type Surface,
  startingTeeth,
  type Teeth,
} from '@shifa/dental-chart';
import dental from '@shifa/i18n/locales/ar/dental.json' with { type: 'json' };
import {
  type Drawing,
  hasPicture,
  hasSign,
  ItemPicture,
  isFront,
  itemName,
  type Marks,
  Mouth,
  marksOf,
  mouthWords,
  plainSurface,
  type Recorded,
  recordsOn,
  type Say,
  shownOn,
  signName,
  signsOf,
  surfaceName,
  ToothPicture,
  toneName,
  toneOf,
  toothLabel,
  toothName,
} from '@shifa/mouth';
import { useState } from 'react';
import {
  ChartLegend,
  type ChartLegendItem,
  ChartMark,
  ItemPicker,
  type ItemPickerGroup,
  ToothCard,
  type ToothCardProps,
  type ToothCardSurface,
  ToothSign,
} from '../src/index.ts';

const texts: Readonly<Record<string, string>> = dental;
export const say: Say = (key, values = {}) =>
  (texts[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '');

export const rec = (
  tooth: number,
  item: Item,
  status: Status = 'existing',
  surfaces: readonly Surface[] = [],
  role: Role | null = null,
): Recorded => ({ tooth, beside: false, ended: null, values: { item, status, surfaces, role } });

export const ADULT = startingTeeth('permanent');
export const MIXED = startingTeeth('mixed');
export const MIXED_RECORDS: readonly Recorded[] = [
  rec(55, 'filling', 'existing', ['O', 'M']),
  rec(54, 'caries', 'finding', ['O', 'D']),
  rec(64, 'steel_crown'),
  rec(75, 'pulpotomy', 'planned'),
  rec(75, 'steel_crown', 'planned'),
  rec(85, 'filling', 'planned', ['O']),
  rec(84, 'extracted'),
  rec(84, 'space_maintainer', 'planned'),
  rec(16, 'sealant'),
];
/** One of everything the drawing tells apart. */
export const RECORDS: readonly Recorded[] = [
  rec(14, 'caries', 'finding', ['O', 'D']),
  rec(16, 'filling', 'existing', ['O', 'M', 'D']),
  rec(17, 'watch', 'finding'),
  rec(18, 'missing', 'finding'),
  rec(11, 'crown'),
  rec(23, 'caries', 'finding', ['B']),
  rec(24, 'bridge', 'existing', [], 'abutment'),
  rec(25, 'missing', 'finding'),
  rec(25, 'bridge', 'existing', [], 'pontic'),
  rec(26, 'bridge', 'existing', [], 'abutment'),
  rec(28, 'extracted'),
  rec(36, 'implant'),
  rec(37, 'mobility', 'finding'),
  rec(46, 'caries', 'finding', ['O']),
  rec(46, 'root_canal', 'planned'),
  rec(46, 'crown', 'planned'),
  rec(47, 'root_canal'),
  rec(48, 'impacted', 'finding'),
  rec(48, 'extracted', 'planned'),
];

const SHOWN = ['O', 'B', 'L', 'M', 'D'] as const satisfies readonly Surface[];
/** The surfaces of a tooth with what each holds, for the card. */
export const surfacesOf = (n: number, records: readonly Recorded[]): ToothCardSurface[] =>
  SHOWN.map((s) => ({
    id: s,
    name: surfaceName(say, n, s),
    plain: plainSurface(say, n, s),
    held: recordsOn(records, n).flatMap(({ values }) => {
      const mark = values.surfaces.includes(s) ? toneOf(values) : null;
      const planned = values.status === 'planned';
      const item = itemName(say, values.item, planned);
      return mark === null ? [] : [{ mark, label: planned ? say('planned', { item }) : item }];
    }),
  }));
export const cardOf = (
  n: number,
  marks: Marks | undefined,
  records: readonly Recorded[],
): Pick<ToothCardProps, 'tooth' | 'surfaces' | 'together'> => ({
  tooth: { number: String(n), name: toothName(say, n), gone: (marks?.gone ?? null) !== null },
  surfaces: surfacesOf(n, records),
  together: isFront(n) ? undefined : { label: 'MOD', surfaces: ['M', 'O', 'D'] },
});

export const legendOf = (records: readonly Recorded[], teeth = ADULT): ChartLegendItem[] => {
  const { tones, signs } = shownOn(marksOf(teeth, records), signsOf(teeth, records));
  return [
    ...tones.map((mark) => ({ mark, label: toneName(say, mark) })),
    ...signs.map((sign) => ({ sign, label: signName(say, sign) })),
  ];
};

const tile = (item: Item, planned: boolean) => ({
  id: item,
  label: itemName(say, item, planned),
  picture: hasPicture(item) ? (
    <ItemPicture item={item} planned={planned} />
  ) : hasSign(item) ? (
    <ToothSign sign={item} size="tile" planned={planned} />
  ) : null,
});
const FOUND = [
  'caries',
  'fracture',
  'periapical_lesion',
  'mobility',
  'root_remnant',
  'impacted',
  'partly_erupted',
  'watch',
  'extracted',
  'missing',
] as const satisfies readonly Item[];
const REPAIR = [
  'filling',
  'root_canal',
  'post_core',
  'crown',
  'veneer',
  'bridge',
  'implant',
  'extracted',
] as const satisfies readonly Item[];
const CHILD = [
  'sealant',
  'fluoride_varnish',
  'pulpotomy',
  'steel_crown',
  'space_maintainer',
] as const satisfies readonly Item[];
export const FAVOURITES = [
  'caries',
  'filling',
  'root_canal',
  'crown',
  'bridge',
  'implant',
  'extracted',
  'missing',
] as const satisfies readonly Item[];

export const favouritesOf = (items: readonly Item[], planned = false): ItemPickerGroup => ({
  id: 'mine',
  title: 'مفضلتي',
  items: items.map((i) => tile(i, planned)),
});
export const groupsOf = (planned = false): ItemPickerGroup[] => {
  const group = (id: string, title: string, items: readonly Item[]) => ({
    id,
    title,
    items: items.map((i) => tile(i, planned)),
  });
  return [
    ...(planned ? [] : [group('found', 'المشاهدات', FOUND)]),
    group('repair', 'ترميم وتعويض', REPAIR),
    group('child', 'أطفال ووقاية', CHILD),
  ];
};

const isSurface = (s: string): s is Surface => (SHOWN as readonly string[]).includes(s);
const isItem = (s: string): s is Item => (ITEMS as readonly string[]).includes(s);

/** The whole of it, working: a press on a tooth or a surface, then an item, records a finding. */
export function DentalChart({
  drawing,
  tooth = 46,
  teeth = ADULT,
  start = RECORDS,
}: {
  drawing: Drawing;
  tooth?: number | null;
  teeth?: Teeth;
  start?: readonly Recorded[];
}) {
  const [records, setRecords] = useState(start);
  const [n, setN] = useState(tooth);
  const [picked, setPicked] = useState<readonly Surface[]>([]);
  const [lens, setLens] = useState<HTMLCanvasElement | null>(null);
  const [mine, setMine] = useState<readonly Item[]>(FAVOURITES);
  const marks = marksOf(teeth, records);
  const press = (next: number, s: Surface | null) => {
    setN(next);
    setPicked((held) => {
      if (s === null) return next === n ? held : [];
      if (next !== n) return [s];
      return held.includes(s) ? held.filter((x) => x !== s) : [...held, s];
    });
  };
  return (
    <div className="@container">
      <div className="flex flex-col gap-4 @4xl:flex-row">
        <div className="flex min-w-0 flex-2 flex-col gap-3">
          <Mouth
            drawing={drawing}
            teeth={teeth}
            marks={marks}
            signs={signsOf(teeth, records)}
            chosen={n === null ? [] : [n]}
            picked={picked}
            words={mouthWords(say)}
            labelOf={(tooth) => toothLabel(say, tooth, records)}
            pieces={{
              mark: (tone) => <ChartMark tone={tone} />,
              sign: ({ sign, planned }) => <ToothSign sign={sign} planned={planned} />,
            }}
            onPress={press}
            onFail={() => undefined}
            lens={lens}
          />
          <ChartLegend items={legendOf(records, teeth)} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <ToothCard
            {...(n === null ? { tooth: null } : cardOf(n, marks[n], records))}
            picture={
              n === null || marks[n] === undefined ? undefined : (
                <ToothPicture
                  drawing={drawing}
                  n={n}
                  marks={marks[n]}
                  picked={picked}
                  onSurface={(s) => {
                    press(n, s);
                  }}
                  canvas={setLens}
                />
              )
            }
            picked={picked}
            onPickedChange={(next) => {
              setPicked(next.filter(isSurface));
            }}
          />
          <ItemPicker
            favourites={favouritesOf(mine)}
            groups={groupsOf()}
            onTake={(id) => {
              if (n === null || !isItem(id)) return;
              setRecords([
                ...records,
                rec(n, id, 'existing', id === 'caries' || id === 'filling' ? picked : []),
              ]);
              setPicked([]);
            }}
            onFavouriteToggle={(id) => {
              if (!isItem(id)) return;
              setMine(mine.includes(id) ? mine.filter((i) => i !== id) : [...mine, id]);
            }}
          />
        </div>
      </div>
    </div>
  );
}
