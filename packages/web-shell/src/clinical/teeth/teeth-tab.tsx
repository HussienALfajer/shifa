// «الأسنان» (slice B-01-05; the approved drawings in design/screens/dental-chart): what to do next
// and undo, the mouth, and beside it what is known of the chosen tooth and what can be recorded on
// it. On a narrower page the panel goes under the mouth; on a phone a press opens the tooth, large,
// from below.
import { standing } from '@shifa/dental-chart';
import {
  Mouth,
  marksOf,
  mouthWords,
  type Pieces,
  shownOn,
  signName,
  signsOf,
  toneName,
  toothLabel,
  useDrawing,
} from '@shifa/mouth';
import {
  Button,
  Callout,
  ChartLegend,
  ChartMark,
  EmptyState,
  IconButton,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  ToothSign,
} from '@shifa/ui';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { Alert } from '../alerts.tsx';
import type { Favourites } from './data.ts';
import { Before, More } from './dialogs.tsx';
import { type Canvas, Panel, type Shared } from './panel.tsx';
import { type DentalText, sayOf } from './text.ts';
import type { Recording } from './use-recording.ts';
import type { TeethPage } from './use-teeth.ts';
import { WholeMouth } from './whole-mouth.tsx';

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
      className="fixed inset-x-0 bottom-0 z-5 flex max-h-room flex-col gap-3 overflow-y-auto rounded-t-overlay border-t border-border-default bg-bg-surface p-4 opacity-99 shadow-modal outline-none"
    >
      <IconButton
        icon="x"
        label={text('closeTooth')}
        className="sticky top-0 z-1 -mb-13 self-end rounded-pill"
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
        <div className="sticky top-(--shifa-size-control-lg) z-2 flex min-w-0 items-center gap-3 bg-bg-app py-1 opacity-99">
          <Line page={page} rec={rec} text={text} />
        </div>
      )}
      <div className="flex flex-col gap-4 @4xl:flex-row">
        {/* One under the other, the panel comes before the legend: it is what a press needs. */}
        <div className="contents min-w-0 flex-2 flex-col gap-3 @4xl:flex">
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
          <div className="order-1 flex flex-wrap items-center justify-between gap-3">
            <ChartLegend items={legend} className="flex-1 basis-(--shifa-width-80)" />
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
          {phone && (
            <div className="order-1">
              <WholeMouth mouth={mouth} rec={rec} text={text} view={view} />
            </div>
          )}
        </div>
        {!phone && <div className="flex min-w-0 flex-1 flex-col gap-3">{panel}</div>}
      </div>
      {isOver && (
        <Sheet rec={rec} text={text}>
          <div className="flex items-center gap-3 pe-13">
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
