// ItemPicker (slice B-01-04), as on the approved dental chart (design/screens/dental-chart, owner,
// 2026-12-28): what can be recorded on a tooth, as small pictures in groups, the dentist's own
// favourites first. Plain digits type a tooth's number, so the favourites answer to Shift and a
// digit from anywhere on the page but a field or a dialog. The caller decides what each group holds;
// nothing is greyed out.
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import { Button } from '../button/button.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { Tab, TabList, TabPanel, Tabs } from '../tabs/tabs.tsx';
import { WORDS } from './words.ts';

export interface ItemPickerItem {
  id: string;
  label: string;
  /** What it leaves on a tooth, or its ToothSign. Decoration. */
  picture: ReactNode;
}
export interface ItemPickerGroup {
  id: string;
  title: string;
  items: readonly ItemPickerItem[];
}

export interface ItemPickerProps {
  /** The favourites, always the first tab («مفضلتي», or «مفضلتي للأطفال» on a milk tooth). */
  favourites: ItemPickerGroup;
  /** The rest, in order. */
  groups: readonly ItemPickerGroup[];
  /** The item in hand: it still waits for a tooth or a surface. */
  taken?: string | null | undefined;
  onTake: (id: string) => void;
  /** Puts an item among the favourites or takes it out; without it they cannot be changed here. */
  onFavouriteToggle?: ((id: string) => void) | undefined;
  /** Another part of the page has the keys. */
  keysOff?: boolean | undefined;
  /** «ماذا يُسجَّل» by default. */
  'aria-label'?: string | undefined;
  className?: string | undefined;
}

/** The favourites that have a key. */
const KEYS = 9;
const busy = (target: EventTarget | null) =>
  document.querySelector('[role$="dialog"][aria-modal="true"], dialog:modal') !== null ||
  (target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input, textarea, select, [role$="dialog"]') !== null));

function useFavouriteKeys(
  items: readonly ItemPickerItem[],
  on: boolean,
  take: (id: string) => void,
) {
  const press = useEffectEvent((event: KeyboardEvent) => {
    // `code`, not `key`: Shift and 1 write something else on every keyboard.
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
    if (digit === undefined || !event.shiftKey || event.ctrlKey || event.altKey || event.metaKey)
      return;
    if (event.repeat || event.defaultPrevented || busy(event.target)) return;
    const item = items[Number(digit) - 1];
    if (item === undefined) return;
    event.preventDefault();
    take(item.id);
  });
  useEffect(() => {
    if (!on) return undefined;
    const listen = (event: KeyboardEvent) => {
      press(event);
    };
    window.addEventListener('keydown', listen);
    return () => {
      window.removeEventListener('keydown', listen);
    };
  }, [on]);
}

const TILE = cn(
  'relative flex min-h-16 min-w-0 cursor-pointer flex-col items-center justify-end gap-0.5 rounded-control border border-border-default bg-bg-surface px-1 pt-4 pb-1 pointer-coarse:pt-2',
  'font-ui text-200 leading-heading text-text-default hover:bg-selection-subtle',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
  // The edge doubles when it is taken: told by more than the colour, with the word bolder.
  'aria-pressed:border-brand-primary aria-pressed:bg-brand-primary-soft aria-pressed:font-semibold aria-pressed:ring-1 aria-pressed:ring-brand-primary',
);

export function ItemPicker({
  favourites,
  groups,
  taken = null,
  onTake,
  onFavouriteToggle,
  keysOff = false,
  'aria-label': label,
  className,
}: ItemPickerProps) {
  const words = WORDS[useDirection()];
  const [tab, setTab] = useState(favourites.id);
  const [editing, setEditing] = useState(false);
  const all = [favourites, ...groups];
  // The groups change with the layer, the favourites with the tooth: a tab that went away gives way
  // to the first.
  const shown = all.some((g) => g.id === tab) ? tab : favourites.id;
  useFavouriteKeys(favourites.items, !editing && !keysOff, onTake);
  const mine = new Set(favourites.items.map((i) => i.id));
  const every = [...new Map(all.flatMap((g) => g.items).map((i) => [i.id, i])).values()];

  const tiles = (items: readonly ItemPickerItem[], keys: boolean, edit: boolean) => (
    <div className="grid grid-cols-4 gap-2">
      {items.map(({ id, label: name, picture }, index) => {
        const key = keys && index < KEYS ? String(index + 1) : undefined;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={edit ? mine.has(id) : taken === id}
            {...(key === undefined ? {} : { 'aria-keyshortcuts': `Shift+${key}` })}
            onClick={() => {
              (edit ? onFavouriteToggle : onTake)?.(id);
            }}
            className={TILE}
          >
            <span aria-hidden="true" className="flex w-full flex-1 items-center justify-center">
              {picture}
            </span>
            <span className="max-w-full break-words">{name}</span>
            {key !== undefined && (
              <span
                aria-hidden="true"
                className="absolute start-1 top-0.5 text-100 leading-none pointer-coarse:hidden"
              >
                <kbd dir="ltr" className="font-ui text-text-muted">
                  ⇧{key}
                </kbd>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      role="group"
      data-slot="item-picker"
      aria-label={label ?? words.label}
      className={cn('min-w-0', className)}
    >
      <Tabs
        value={shown}
        onValueChange={(next) => {
          setTab(next);
          setEditing(false);
        }}
        className="gap-2"
      >
        <TabList aria-label={words.groups} className="gap-0">
          {all.map((g) => (
            <Tab key={g.id} value={g.id} className="flex-auto justify-center px-2 text-200">
              {g.title}
            </Tab>
          ))}
        </TabList>
        {all.map((g) => {
          const own = g.id === favourites.id;
          const edit = own && editing;
          return (
            <TabPanel key={g.id} value={g.id} className="flex flex-col items-start gap-2">
              {edit && <p className="m-0 text-200 text-text-muted">{words.hint}</p>}
              {own && !edit && g.items.length === 0 && (
                <p className="m-0 text-200 text-text-muted">{words.none}</p>
              )}
              <div className="w-full">{tiles(edit ? every : g.items, own && !edit, edit)}</div>
              {own && onFavouriteToggle !== undefined && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(!editing);
                  }}
                >
                  {edit ? words.done : words.edit}
                </Button>
              )}
            </TabPanel>
          );
        })}
      </Tabs>
    </div>
  );
}
