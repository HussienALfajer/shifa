// The components of B-01 (the dental chart, drawings approved by the owner 2026-12-28) as data for
// the design-system bundle: only JSON crosses from a Design canvas into the bundle's React
// (bundle-entry.tsx). A picture is a sign's name here; in code the mouth package draws the tooth.
import { useState } from 'react';
import {
  ChartLegend,
  ItemPicker as CodeItemPicker,
  ToothCard as CodeToothCard,
  type ItemPickerGroup,
  type ItemPickerProps,
  type ToothCardProps,
  ToothSign,
  type ToothSignName,
} from '../../src/index.ts';

export { ChartLegend };

/** Works in the canvas: a press chooses a surface and takes it back. */
export function ToothCard({
  picked: first = [],
  ...props
}: Pick<ToothCardProps, 'tooth' | 'surfaces' | 'picked' | 'together'>) {
  const [picked, setPicked] = useState(first);
  return <CodeToothCard {...props} picked={picked} onPickedChange={setPicked} />;
}

type GroupData = Pick<ItemPickerGroup, 'id' | 'title'> & {
  items: { id: string; label: string; sign: ToothSignName }[];
};
const drawn = ({ items, ...group }: GroupData, planned: boolean): ItemPickerGroup => ({
  ...group,
  items: items.map(({ sign, ...item }) => ({
    ...item,
    picture: <ToothSign sign={sign} planned={planned} size="tile" />,
  })),
});

/** Works in the canvas: a press takes the item in hand. The keys stay off there. */
export function ItemPicker({
  favourites,
  groups,
  taken: first = null,
  planned = false,
}: Pick<ItemPickerProps, 'taken'> & {
  favourites: GroupData;
  groups: GroupData[];
  planned?: boolean;
}) {
  const [taken, setTaken] = useState(first);
  return (
    <CodeItemPicker
      favourites={drawn(favourites, planned)}
      groups={groups.map((g) => drawn(g, planned))}
      taken={taken}
      onTake={setTaken}
      keysOff
    />
  );
}
