// «الأسنان» (slice B-01-05; the approved drawings in design/screens/dental-chart): what to do next
// and undo, the mouth, and beside it what is known of the chosen tooth and what can be recorded on
// it. On a narrower page the panel goes under the mouth; on a phone a press opens the tooth, large,
// from below.
import {
  ITEMS,
  type Item,
  isFavourite,
  isFound,
  isGone,
  type Mouth as MouthOf,
  type Surface,
  standing,
} from '@shifa/dental-chart';
import {
  type Drawing,
  isFront,
  itemName,
  type Marks,
  Mouth,
  type MouthMarks,
  marksOf,
  mouthWords,
  NO_MARKS,
  type Pieces,
  plainSurface,
  recordsOn,
  shownOn,
  signName,
  signsOf,
  surfaceName,
  ToothPicture,
  toneName,
  toneOf,
  toothLabel,
  toothName,
  useDrawing,
} from '@shifa/mouth';
import {
  Button,
  Callout,
  ChartLegend,
  ChartMark,
  cn,
  EmptyState,
  IconButton,
  ItemPicker,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  ToothCard,
  ToothSign,
} from '@shifa/ui';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { Alert } from '../alerts.tsx';
import { BridgeMaker } from './bridge-maker.tsx';
import type { Favourites } from './data.ts';
import { Before, More } from './dialogs.tsx';
import { CARD, favouritesOf, groupsOf, QUIET, ROW } from './parts.tsx';
import { isFresh, Records } from './records.tsx';
import { type DentalText, nameOf, sayOf } from './text.ts';
import { ToothWords } from './tooth-words.tsx';
import { isOnSurfaces, type Recording, recordsAt } from './use-recording.ts';
import type { TeethPage } from './use-teeth.ts';
import { WholeMouth } from './whole-mouth.tsx';

/** The neck is painted where a record has it, and not offered here (the approved drawings). */
const SHOWN = ['O', 'B', 'L', 'M', 'D'] as const satisfies readonly Surface[];
const isSurface = (s: string): s is Surface => (SHOWN as readonly string[]).includes(s);
const isItem = (s: string): s is Item => (ITEMS as readonly string[]).includes(s);

type Canvas = HTMLCanvasElement | null;
interface Shared {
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
  return (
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
        className="flex-1 *:flex-1 *:px-2"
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

function Panel({
  page,
  mouth,
  rec,
  text,
  marks,
  drawing,
  onLens,
  phone,
  active,
  favourites,
}: Shared & {
  marks: MouthMarks;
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
            onFavouriteToggle={(id) => {
              if (isItem(id)) favourites.toggle(whose, id);
            }}
          />
          {favourites.failed && (
            <p role="status" className="m-0 text-200 leading-body text-status-danger-fg">
              {text('favouritesFailed')}
            </p>
          )}
          {asked !== null && <Asked item={asked} rec={rec} text={text} />}
        </>
      )}
      {many === null && n !== null && <ToothWords key={n} n={n} {...shared} />}
    </>
  );
}

/** What to do next, or what was just done; and the way back. */
function Line({ page, rec, text }: Pick<Shared, 'page' | 'rec' | 'text'>) {
  return (
    <>
      <p
        data-testid="teeth-line"
        role="status"
        className="m-0 min-w-0 flex-1 text-body leading-body font-semibold"
      >
        {rec.typed === '' ? rec.line : `${rec.typed}_`}
      </p>
      {!rec.readOnly && (
        <Button className="rounded-pill" disabled={!page.view.canUndo} onClick={rec.undo}>
          {text('undo')}
        </Button>
      )}
    </>
  );
}

/** A phone: the tooth lies over the mouth, and the visit's bar under it waits. */
function Sheet({ rec, text, children }: { rec: Recording; text: DentalText; children: ReactNode }) {
  const place = useRef<HTMLElement>(null);
  // Opened from a tooth, and closed back to it.
  const tooth = useRef(rec.n);
  useEffect(() => {
    tooth.current = rec.n;
  }, [rec.n]);
  useEffect(() => {
    place.current?.focus({ preventScroll: true });
    return () => {
      const back = `[data-tooth="${String(tooth.current)}"]`;
      document.querySelector<HTMLElement>(back)?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <section
      ref={place}
      data-testid="tooth-sheet"
      tabIndex={-1}
      aria-label={text('chosenTooth')}
      // Not wholly opaque: Chromium cuts the wrong end of a canvas under an opaque sheet.
      className="fixed inset-x-0 bottom-0 z-5 flex max-h-room flex-col gap-3 overflow-y-auto rounded-t-overlay border-t border-border-default bg-bg-surface p-4 opacity-[0.999] shadow-modal outline-none"
    >
      <IconButton
        icon="x"
        label={text('closeTooth')}
        className="sticky top-0 z-1 -mb-14 self-end rounded-pill"
        onClick={rec.closeSheet}
      />
      {children}
    </section>
  );
}

export function TeethTab({
  page,
  rec,
  text,
  phone,
  active,
  alerts,
  favourites,
}: {
  page: TeethPage;
  rec: Recording;
  text: DentalText;
  phone: boolean;
  /** It is the tab that is open. */
  active: boolean;
  alerts: readonly Alert[];
  favourites: Favourites;
}) {
  const { view } = page;
  const { mouth } = view;
  if (page.mouth === 'denied')
    return <EmptyState icon="eye-slash" title={text('denied')} description={text('deniedText')} />;
  if (page.mouth === 'failed')
    return (
      <Callout
        tone="danger"
        title={text('failed')}
        action={
          <Button size="sm" onClick={page.retry}>
            {text('retry')}
          </Button>
        }
      >
        {text(page.visitId === null ? 'failedChart' : 'failedText')}
      </Callout>
    );
  if (page.mouth === 'loading' || mouth === null)
    return (
      <SkeletonGroup label={text('loading')} className="flex flex-col gap-4">
        <Skeleton shape="block" className="h-(--shifa-size-dialog)" />
      </SkeletonGroup>
    );
  return (
    <Ready
      page={page}
      mouth={mouth}
      rec={rec}
      text={text}
      phone={phone}
      active={active}
      alerts={alerts}
      favourites={favourites}
    />
  );
}

function Ready({
  page,
  mouth,
  rec,
  text,
  phone,
  active,
  alerts,
  favourites,
}: Shared & {
  phone: boolean;
  active: boolean;
  alerts: readonly Alert[];
  favourites: Favourites;
}) {
  const { view } = page;
  const { drawing, canChoose, choose, onFail } = useDrawing();
  const [lens, setLens] = useState<Canvas>(null);
  const { teeth, records, notes } = mouth;
  const say = useMemo(() => sayOf(text), [text]);
  const { noted, marks, signs, legend } = useMemo(() => {
    const on = [...new Set(standing(notes).flatMap((r) => r.tooth ?? []))];
    const drawn = marksOf(teeth, records);
    const small = signsOf(teeth, records, on);
    const shown = shownOn(drawn, small);
    return {
      noted: on,
      marks: drawn,
      signs: small,
      legend: [
        ...shown.tones.map((mark) => ({ mark, label: toneName(say, mark) })),
        ...shown.signs.map((sign) => ({ sign, label: signName(say, sign) })),
      ],
    };
  }, [teeth, records, notes, say]);
  const words = useMemo(() => mouthWords(say), [say]);
  const { n, many, bridge } = rec;
  const chosen = useMemo(
    () => many ?? (bridge !== null ? bridge.span : n === null ? [] : [n]),
    [many, bridge, n],
  );
  const panel = (
    <Panel
      page={page}
      mouth={mouth}
      rec={rec}
      text={text}
      marks={marks}
      drawing={drawing}
      onLens={setLens}
      phone={phone}
      active={active}
      favourites={favourites}
    />
  );
  const isOver = phone && rec.sheet;
  return (
    <div data-testid="teeth" className="@container flex min-w-0 flex-col gap-3">
      {!isOver && (
        <div className="sticky top-(--shifa-size-control-lg) z-2 flex min-w-0 items-center gap-3 bg-bg-app py-1 opacity-[0.999]">
          <Line page={page} rec={rec} text={text} />
        </div>
      )}
      <div className="flex flex-col gap-4 @4xl:flex-row">
        <div className="flex min-w-0 flex-2 flex-col gap-3">
          <Mouth
            drawing={drawing}
            teeth={teeth}
            marks={marks}
            signs={signs}
            chosen={chosen}
            picked={rec.surfaces}
            words={words}
            labelOf={(tooth) => toothLabel(say, tooth, records, noted)}
            pieces={PIECES}
            onPress={rec.press}
            onFail={onFail}
            lens={lens}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ChartLegend items={legend} className="flex-1" />
            {canChoose && (
              <SegmentedControl
                aria-label={text('drawing')}
                items={[
                  { value: 'solid', label: text('drawSolid') },
                  { value: 'flat', label: text('drawFlat') },
                ]}
                value={drawing}
                onValueChange={(next) => {
                  choose(next === 'flat' ? 'flat' : 'solid');
                }}
              />
            )}
          </div>
          {phone && <WholeMouth mouth={mouth} rec={rec} text={text} view={view} />}
        </div>
        {!phone && <div className="flex min-w-0 flex-1 flex-col gap-3">{panel}</div>}
      </div>
      {isOver && (
        <Sheet rec={rec} text={text}>
          <div className="flex items-center gap-3 pe-14">
            <Line page={page} rec={rec} text={text} />
          </div>
          {panel}
        </Sheet>
      )}
      {rec.wait !== null && (
        <Before
          wait={rec.wait}
          alerts={alerts}
          text={text}
          onClose={() => {
            rec.ask(null);
          }}
        />
      )}
      {rec.more !== null && (
        <More
          id={rec.more}
          rec={rec}
          text={text}
          view={view}
          onClose={() => {
            rec.openMore(null);
          }}
        />
      )}
    </div>
  );
}
const PIECES: Pieces = {
  mark: (tone) => <ChartMark tone={tone} />,
  sign: ({ sign, planned }) => <ToothSign sign={sign} planned={planned} />,
};
