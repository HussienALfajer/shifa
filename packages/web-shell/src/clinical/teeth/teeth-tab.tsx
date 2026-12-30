// «الأسنان» (slice B-01-05; the approved drawings in design/screens/dental-chart): what to do next
// and undo, the mouth, and beside it what is known of the chosen tooth and what can be recorded on
// it. On a narrower page the panel goes under the mouth; on a phone a press opens the tooth, large,
// from below.
import { SHOWN, type Shown, shownOf, standing, TOLD_MOST, tellTooth } from '@shifa/dental-chart';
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
import { fullDate } from '../../appointments/time.ts';
import type { Alert } from '../alerts.tsx';
import type { Favourites } from './data.ts';
import { Before, More } from './dialogs.tsx';
import { type Canvas, Panel, type Shared } from './panel.tsx';
import { ReadingOver, type ReadSubject, toldOf } from './reading-over.tsx';
import { type DentalText, sayOf } from './text.ts';
import { listenerOf, type Reading } from './use-reading.ts';
import type { Recording } from './use-recording.ts';
import type { TeethPage } from './use-teeth.ts';
import { WholeMouth } from './whole-mouth.tsx';

/** What to do next, or what was just done; and the way back. */
function Line({
  page,
  rec,
  text,
  onTell,
}: Pick<Shared, 'page' | 'rec' | 'text'> & { onTell: () => void }) {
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
      <Button className="rounded-pill" onClick={onTell}>
        {text('tell')}
      </Button>
    </>
  );
}

const isShown = (value: string): value is Shown => (SHOWN as readonly string[]).includes(value);

/** What of the mouth is shown, on which day, and its paper (spec B-01b criteria 1, 2, 6). */
function Strip({
  reading,
  subject,
  isBare,
  text,
}: {
  reading: Reading;
  subject: ReadSubject;
  /** The filter leaves nothing to show. */
  isBare: boolean;
  text: DentalText;
}) {
  const { day, shown, page } = reading;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <SegmentedControl
          aria-label={text('shown')}
          items={SHOWN.map((s) => ({ value: s, label: text(`shown_${s}`) }))}
          value={shown}
          onValueChange={(next) => {
            if (isShown(next)) reading.setShown(next);
          }}
          className="max-sm:w-full max-sm:*:flex-1 max-sm:*:px-2"
        />
        <Button
          className="rounded-pill"
          onClick={() => {
            reading.setOpen({ kind: 'day' });
          }}
        >
          {day === null ? text('dayButton') : text('dayButtonOn', { date: fullDate(day) })}
        </Button>
        {page.view.read?.mayPrint === true && subject.branchId !== null && (
          <Button
            className="rounded-pill"
            onClick={() => {
              reading.setOpen({ kind: 'print' });
            }}
          >
            {text('print')}
          </Button>
        )}
      </div>
      {isBare && (
        <p role="status" className="m-0 text-data leading-body text-text-muted">
          {text('shownHereNone')}
        </p>
      )}
    </div>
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
  reading,
  subject,
  account = null,
  rec,
  text,
  phone,
  active,
  alerts,
  favourites,
}: {
  reading: Reading;
  subject: ReadSubject;
  /** «حساب الزيارة»; null: these teeth are of no open visit. */
  account?: ReactNode;
  rec: Recording;
  text: DentalText;
  phone: boolean;
  /** It is the tab that is open. */
  active: boolean;
  alerts: readonly Alert[];
  favourites: Favourites;
}) {
  const page: TeethPage = reading.page;
  const { mouth } = page.view;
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
      reading={reading}
      subject={subject}
      account={account}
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
  reading,
  subject,
  account,
  page,
  mouth,
  rec,
  text,
  phone,
  active,
  alerts,
  favourites,
}: Shared & {
  reading: Reading;
  subject: ReadSubject;
  account: ReactNode;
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
  const { shown: filter } = reading;
  /** The panel tells all of a tooth, whatever the filter leaves of it on the mouth. */
  const full = useMemo(() => marksOf(teeth, records), [teeth, records]);
  const { noted, marks, signs, legend, visible } = useMemo(() => {
    const isAll = filter === 'all';
    const seen = isAll ? records : shownOf(records, filter);
    // A note of a tooth is of what is there, not of a plan.
    const on =
      isAll || filter === 'existing'
        ? [...new Set(standing(notes).flatMap((r) => r.tooth ?? []))]
        : [];
    const drawn = marksOf(teeth, seen);
    const small = signsOf(teeth, seen, on);
    const shown = shownOn(drawn, small);
    return {
      noted: on,
      visible: seen,
      marks: drawn,
      signs: small,
      legend: [
        ...shown.tones.map((mark) => ({ mark, label: toneName(say, mark) })),
        ...shown.signs.map((sign) => ({ sign, label: signName(say, sign) })),
      ],
    };
  }, [teeth, records, notes, say, filter]);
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
      marks={full}
      drawing={drawing}
      reading={reading}
      subject={subject}
      onLens={setLens}
      phone={phone}
      active={active}
      favourites={favourites}
    />
  );
  const isOver = phone && rec.sheet;
  const tell = () => {
    const to = listenerOf(view.read?.ageYears ?? null, subject.sex);
    const first = n === null ? null : tellTooth(mouth, { tooth: n, beside: false }, to);
    // The chosen tooth is told at once; of the whole mouth it is first chosen what is told.
    if (first === null) {
      reading.setOpen({ kind: 'told' });
      return;
    }
    const all = toldOf(reading, subject);
    const isHere = (t: (typeof all)[number]) => t.tooth === n && !t.beside;
    const rest = all.filter((t) => !isHere(t)).slice(0, TOLD_MOST - 1);
    reading.setTelling({ mouth, list: [first, ...rest], first });
  };
  const isBare =
    filter === 'here' &&
    !visible.some((r) => r.values.status === 'done_here' || r.values.status === 'here_before');
  return (
    <div data-testid="teeth" className="@container flex min-w-0 flex-col gap-3">
      {!isOver && (
        <div className="sticky top-(--shifa-size-control-lg) z-2 flex min-w-0 items-center gap-3 bg-bg-app py-1 opacity-99">
          <Line page={page} rec={rec} text={text} onTell={tell} />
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
            labelOf={(tooth) => toothLabel(say, tooth, visible, noted)}
            pieces={PIECES}
            onPress={rec.press}
            onFail={onFail}
            lens={lens}
          />
          <div className="order-1">
            <Strip reading={reading} subject={subject} isBare={isBare} text={text} />
          </div>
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
          {account !== null && <div className="order-1">{account}</div>}
        </div>
        {!phone && <div className="flex min-w-0 flex-1 flex-col gap-3">{panel}</div>}
      </div>
      {isOver && (
        <Sheet rec={rec} text={text}>
          <div className="flex items-center gap-3 pe-13">
            <Line page={page} rec={rec} text={text} onTell={tell} />
          </div>
          {panel}
        </Sheet>
      )}
      <ReadingOver reading={reading} subject={subject} text={text} onDay={rec.drop} />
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
