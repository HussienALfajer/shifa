// Small shared pieces of the teeth: the box of a card, a question with ready answers, the items as
// they lie in the picker, and the mark of a record.
import type { Item, ToothValues } from '@shifa/dental-chart';
import { hasPicture, hasSign, ItemPicture, itemName, toneOf } from '@shifa/mouth';
import { ChartMark, cn, type ItemPickerGroup, ToggleChip, ToothSign } from '@shifa/ui';
import type { ReactNode } from 'react';
import { type DentalText, sayOf } from './text.ts';

export const CARD =
  'flex min-w-0 flex-col gap-3 rounded-surface border border-(--shifa-card-border) bg-(--shifa-card-bg) p-3';
export const QUIET = 'm-0 text-200 leading-body text-text-muted';
export const ROW = 'flex min-w-0 flex-wrap items-center gap-2';

/** One question and its ready answers: a press answers it. */
export function Answers<V extends string>({
  label,
  ask,
  all,
  value,
  above = false,
  onPick,
}: {
  label: string;
  /** Shown before the answers. */
  ask?: string | undefined;
  all: readonly { value: V; name: string }[];
  value?: V | null | undefined;
  /** The question on a line of its own. */
  above?: boolean;
  onPick: (value: V) => void;
}) {
  return (
    <fieldset aria-label={label} className={cn('m-0 border-0 p-0', ROW)}>
      {ask !== undefined && (
        <span className={cn('text-200 text-text-muted', above && 'basis-full')}>{ask}</span>
      )}
      {all.map((a) => (
        <ToggleChip
          key={a.value}
          {...(value === undefined ? {} : { pressed: value === a.value })}
          onClick={() => {
            onPick(a.value);
          }}
        >
          {a.name}
        </ToggleChip>
      ))}
    </fieldset>
  );
}

/** What a record looks like on the mouth, before its name. Decoration: the name says it. */
export function RecordMark({ values }: { values: ToothValues }) {
  const tone = toneOf(values);
  let mark: ReactNode = null;
  if (tone !== null) mark = <ChartMark tone={tone} />;
  else if (hasSign(values.item))
    mark = <ToothSign sign={values.item} planned={values.status === 'planned'} />;
  else if (values.status === 'planned') mark = <ChartMark tone="planned" />;
  return (
    <span
      aria-hidden="true"
      data-theme="light"
      className="flex size-6 shrink-0 items-center justify-center rounded-input dark:bg-clinical-sheet-bg"
    >
      {mark}
    </span>
  );
}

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

const tile = (text: DentalText, item: Item, planned: boolean) => ({
  id: item,
  label: itemName(sayOf(text), item, planned),
  picture: hasPicture(item) ? (
    <ItemPicture item={item} planned={planned} />
  ) : hasSign(item) ? (
    <ToothSign sign={item} size="tile" planned={planned} />
  ) : null,
});
/** What is seen in the mouth is not planned, so its tab goes with the plan. */
export function groupsOf(text: DentalText, planned: boolean): ItemPickerGroup[] {
  const group = (id: string, title: string, items: readonly Item[]) => ({
    id,
    title,
    items: items.map((i) => tile(text, i, planned)),
  });
  return [
    ...(planned ? [] : [group('found', text('groupFound'), FOUND)]),
    group('repair', text('groupRepair'), REPAIR),
    group('child', text('groupChild'), CHILD),
  ];
}
export const favouritesOf = (
  text: DentalText,
  whose: 'adult' | 'child',
  items: readonly Item[],
  planned: boolean,
): ItemPickerGroup => ({
  id: 'mine',
  title: text(whose === 'child' ? 'groupMineChild' : 'groupMine'),
  items: items.map((i) => tile(text, i, planned)),
});
