// What can be recorded: small pictures in groups, the dentist's own favourites first.
import { useState } from 'react';
import type { Layer } from '../dental/model.ts';
import { ToolPicture } from '../mouth/tools.tsx';
import { useKeys } from '../mouth/use-page.ts';
import {
  type AnyItem,
  FOUND,
  type Group,
  groupsOf,
  isExtra,
  itemsOf,
  nameOf,
} from './catalogue.ts';
import { SignMark } from './sign.tsx';
import type { VisitState, Whose } from './use-visit.ts';

const EVERY: readonly AnyItem[] = (['found', 'repair', 'child'] as const).flatMap((g) =>
  itemsOf(g, 'existing', []),
);
const inField = (t: EventTarget | null) =>
  t instanceof HTMLElement && t.closest('input, textarea, [role$="dialog"]') !== null;

export function Items({
  layer,
  phone,
  taken,
  visit,
  whose,
  onTake,
}: {
  layer: Layer;
  phone: boolean;
  /** In the hand: it still wants a tooth or a surface. */
  taken: AnyItem | undefined;
  visit: VisitState;
  /** On a milk tooth the children's own come first. */
  whose: Whose;
  onTake: (item: AnyItem) => void;
}) {
  const [picked, setGroup] = useState<Group['id']>('mine');
  const [editing, setEditing] = useState(false);
  const mine = visit.favourites[whose];
  const groups = groupsOf(layer);
  const group = groups.some((g) => g.id === picked) ? picked : 'mine';
  const items = editing ? [...new Set([...mine, ...EVERY])] : itemsOf(group, layer, mine);
  // Plain digits type a tooth's number, so the favourites answer to Shift and a digit.
  useKeys((e) => {
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (!e.shiftKey || !digit || editing || inField(e.target)) return;
    const item = itemsOf('mine', layer, mine)[Number(digit) - 1];
    if (!item) return;
    e.preventDefault();
    onTake(item);
  });
  return (
    <section className="items" aria-label="ماذا يُسجَّل">
      <div className="groups" role="tablist" aria-label="أنواع ما يُسجَّل">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={group === g.id}
            onClick={() => {
              setGroup(g.id);
              setEditing(false);
            }}
          >
            {g.id === 'mine' && whose === 'child' ? 'مفضلتي للأطفال' : g.name}
          </button>
        ))}
      </div>
      {editing ? <p className="quiet">اضغط ما تريده في مفضلتك، واضغطه ثانية لتزيله.</p> : null}
      <div className="tool-row">
        {items.map((item, i) => (
          <button
            key={item}
            type="button"
            className="tool"
            aria-pressed={editing ? mine.includes(item) : taken === item}
            onClick={() => {
              if (editing) visit.toggleFavourite(whose, item);
              else onTake(item);
            }}
          >
            {isExtra(item) ? (
              <SignMark sign={item} planned={layer === 'planned'} />
            ) : (
              <ToolPicture tool={item} layer={FOUND.has(item) ? 'existing' : layer} />
            )}
            <span>{nameOf(item, layer)}</span>
            {group === 'mine' && !editing && !phone && i < 9 ? (
              <kbd aria-hidden="true">{`⇧${String(i + 1)}`}</kbd>
            ) : null}
          </button>
        ))}
      </div>
      {group === 'mine' ? (
        <button
          type="button"
          className="link"
          onClick={() => {
            setEditing(!editing);
          }}
        >
          {editing ? 'تم الاختيار' : 'غيّر المفضلة'}
        </button>
      ) : null}
    </section>
  );
}
