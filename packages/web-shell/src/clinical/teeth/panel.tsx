// Beside the mouth (slice B-01-05; the approved drawings): the chosen tooth, large, what was recorded
// on it in this visit, what can be recorded, and the rest that is known of it.
import {
  ITEMS,
  type Item,
  isFavourite,
  isFound,
  isGone,
  type Mouth as MouthOf,
  type Surface,
} from '@shifa/dental-chart';
import {
  type Drawing,
  isFront,
  itemName,
  type Marks,
  type MouthMarks,
  NO_MARKS,
  plainSurface,
  recordsOn,
  surfaceName,
  ToothPicture,
  toneOf,
  toothName,
} from '@shifa/mouth';
import { Button, cn, ItemPicker, SegmentedControl, ToothCard } from '@shifa/ui';
import { useEffect, useRef } from 'react';
import { LeftOnInvoice } from '../charging/after.tsx';
import { BridgeMaker } from './bridge-maker.tsx';
import type { Favourites } from './data.ts';
import { isOnSurfaces } from './drafts.ts';
import { CARD, favouritesOf, groupsOf, QUIET, ROW } from './parts.tsx';
import type { ReadSubject } from './reading-over.tsx';
import { isFresh, Records } from './records.tsx';
import { type DentalText, nameOf, sayOf } from './text.ts';
import { ToothWords } from './tooth-words.tsx';
import type { Reading } from './use-reading.ts';
import { type Recording, recordsAt } from './use-recording.ts';
import type { TeethPage } from './use-teeth.ts';
import { WholeMouth } from './whole-mouth.tsx';

/** The neck is painted where a record has it, and not offered here (the approved drawings). */
const SHOWN = ['O', 'B', 'L', 'M', 'D'] as const satisfies readonly Surface[];
const isSurface = (s: string): s is Surface => (SHOWN as readonly string[]).includes(s);
const isItem = (s: string): s is Item => (ITEMS as readonly string[]).includes(s);

export type Canvas = HTMLCanvasElement | null;
export interface Shared {
  page: TeethPage;
  mouth: MouthOf;
  rec: Recording;
  text: DentalText;
}

/** The chosen tooth, large, with the surfaces the next record goes on. */
function Chosen({
  n,
  mouth,
  marks,
  rec,
  text,
  drawing,
  onLens,
}: Omit<Shared, 'page'> & {
  n: number;
  marks: Marks;
  drawing: Drawing;
  onLens: (canvas: Canvas) => void;
}) {
  const say = sayOf(text);
  const records = recordsOn(mouth.records, n);
  const heldOn = (s: Surface) =>
    records.flatMap(({ values }) => {
      const mark = values.surfaces.includes(s) ? toneOf(values) : null;
      if (mark === null) return [];
      const planned = values.status === 'planned';
      const item = itemName(say, values.item, planned);
      return [{ mark, label: planned ? text('planned', { item }) : item }];
    });
  const isBare = isGone(recordsAt(mouth, n));
  // Under the mouth on a tablet: the card comes into view, and the mouth stays there.
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    place.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [n]);
  return (
    <div
      ref={place}
      className="scroll-mt-(--shifa-width-37-5) scroll-mb-(--shifa-width-60)"
      data-testid="chosen-tooth"
    >
      <ToothCard
        tooth={{ number: String(n), name: toothName(say, n), gone: isBare }}
        picture={
          <ToothPicture
            drawing={drawing}
            n={n}
            marks={marks}
            picked={rec.surfaces}
            onSurface={rec.pick}
            canvas={onLens}
          />
        }
        // Only read: which tooth it is, and its picture.
        surfaces={
          rec.readOnly
            ? []
            : SHOWN.map((s) => ({
                id: s,
                name: surfaceName(say, n, s),
                plain: plainSurface(say, n, s),
                held: heldOn(s),
              }))
        }
        picked={rec.surfaces}
        onPickedChange={(next) => {
          rec.pickAll(next.filter(isSurface));
        }}
        together={
          rec.readOnly || isFront(n) ? undefined : { label: 'MOD', surfaces: ['M', 'O', 'D'] }
        }
      />
    </div>
  );
}

function ManyCard({ many, text }: { many: readonly number[]; text: DentalText }) {
  return (
    <div className={CARD}>
      <h2 className="m-0 text-body leading-heading font-semibold">
        {many.length === 0 ? text('severalEmpty') : `${text('severalTeeth')}: ${many.join('، ')}`}
      </h2>
      <p className={QUIET}>{text('severalHint')}</p>
    </div>
  );
}

/** Taken before its tooth or surfaces: what it still waits for, and the way back. */
function Asked({ item, rec, text }: { item: Item; rec: Recording; text: DentalText }) {
  const { n, surfaces } = rec;
  const name = nameOf(text, {
    item,
    status: rec.layer === 'planned' ? 'planned' : 'existing',
  });
  let words = text('takePress', { item: name });
  if (n !== null) {
    const number = String(n);
    words =
      surfaces.length > 0
        ? text('takeForOn', { item: name, number, surfaces: rec.surfacesOf(n) })
        : text('takeFor', { item: name, number });
  }
  return (
    <div className={CARD}>
      <p className="m-0 text-data leading-body font-semibold">{words}</p>
      <div className={ROW}>
        <Button
          variant="primary"
          size="sm"
          disabled={n === null || (isOnSurfaces(item) && surfaces.length === 0)}
          onClick={rec.confirm}
        >
          {text('takeIt', { item: name })}
        </Button>
        <Button variant="ghost" size="sm" onClick={rec.drop}>
          {text('cancel')}
        </Button>
      </div>
    </div>
  );
}

function Tools({ rec, text, phone }: { rec: Recording; text: DentalText; phone: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <SegmentedControl
        aria-label={text('layer')}
        items={[
          { value: 'existing', label: text('layerExisting') },
          { value: 'planned', label: text('layerPlanned') },
        ]}
        value={rec.layer}
        onValueChange={(next) => {
          rec.takeLayer(next === 'planned' ? 'planned' : 'existing');
        }}
        className={cn(
          'flex-1 *:flex-1 *:px-2',
          // A plan is not taken for what is in the mouth (criterion 9; the approved drawings).
          rec.layer === 'planned' &&
            '*:data-checked:border-transparent! *:data-checked:bg-clinical-planned! *:data-checked:text-bg-surface!',
        )}
      />
      {!phone && (
        <Button
          className={cn('rounded-pill', rec.many !== null && 'bg-selection-strong')}
          aria-pressed={rec.many !== null}
          onClick={rec.toggleMany}
        >
          {text('several')}
        </Button>
      )}
    </div>
  );
}

export function Panel({
  page,
  mouth,
  rec,
  text,
  marks,
  drawing,
  reading,
  subject,
  onLens,
  phone,
  active,
  favourites,
}: Shared & {
  marks: MouthMarks;
  reading: Reading;
  subject: ReadSubject;
  drawing: Drawing;
  onLens: (canvas: Canvas) => void;
  phone: boolean;
  active: boolean;
  favourites: Favourites;
}) {
  const { view } = page;
  const { n, many, asked, whose } = rec;
  const planned = rec.layer === 'planned';
  if (!rec.readOnly && rec.units.length > 0)
    return (
      <>
        <Tools rec={rec} text={text} phone={phone} />
        <BridgeMaker rec={rec} text={text} />
      </>
    );
  const visitId = rec.writing?.visitId ?? rec.visitId;
  const fresh = n === null ? [] : recordsAt(mouth, n).filter((r) => isFresh(r, visitId));
  const shared = { mouth, rec, text, view };
  // A favourite stays where it is while it only is not planned; a milk tooth has no implant.
  const mine = favourites.lists[whose].filter(
    (i) => isFavourite(i, whose === 'child') && !(planned && isFound(i)),
  );
  return (
    <>
      {!rec.readOnly && <Tools rec={rec} text={text} phone={phone} />}
      {many !== null && <ManyCard many={many} text={text} />}
      {many === null && n === null && !phone && <WholeMouth {...shared} />}
      {many === null && n !== null && (
        <Chosen
          n={n}
          mouth={mouth}
          marks={marks[n] ?? NO_MARKS}
          rec={rec}
          text={text}
          drawing={drawing}
          onLens={onLens}
        />
      )}
      <LeftOnInvoice view={view} />
      {many === null && fresh.length > 0 && (
        <section aria-label={text('fresh')} className={cn(CARD, 'py-1')}>
          <Records records={fresh} rec={rec} text={text} view={view} />
        </section>
      )}
      {!rec.readOnly && (
        <>
          <ItemPicker
            // Of a child and of an adult they are not the same: another tab is open.
            key={whose}
            favourites={favouritesOf(text, whose, mine, planned)}
            groups={groupsOf(text, planned)}
            taken={rec.bridge === null ? asked : 'bridge'}
            keysOff={!active}
            onTake={(id) => {
              if (isItem(id)) rec.take(id);
            }}
            onFavouriteToggle={
              favourites.toggle === null
                ? undefined
                : (id) => {
                    if (isItem(id)) favourites.toggle?.(whose, id);
                  }
            }
          />
          {favourites.failed && (
            <p role="status" className="m-0 text-200 leading-body text-status-danger-fg">
              {text('favouritesFailed')}
            </p>
          )}
          {asked !== null && <Asked item={asked} rec={rec} text={text} />}
        </>
      )}
      {many === null && n !== null && (
        <ToothWords key={n} n={n} {...shared} reading={reading} subject={subject} />
      )}
    </>
  );
}
