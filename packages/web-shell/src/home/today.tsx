// «اليوم» (slice A-13-03; spec A-13 criteria 2, 5, 6, 19, 23; drawing `A13Home`): the day's counts by the
// blocks the server gave, a doctor's own patients first. An owner who is a doctor sees the branch on one
// line under them. A part that did not come is named as not read, never shown as zero.
import {
  Button,
  Callout,
  Card,
  FigureTile,
  FigureTiles,
  SkeletonGroup,
  SkeletonText,
  WaitingNote,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import { wallClock } from '../appointments/time.ts';
import { useText } from '../text.ts';
import type { HomeBilling, HomeQueue } from './data.ts';
import { type HomeText, useHomeText } from './words.ts';

interface Tile {
  label: string;
  value: number;
  note?: string | undefined;
}

/** One line on a wide page; two on a line below it, the first of five alone on its own. */
const GRID: Readonly<Record<number, string>> = {
  2: 'grid-cols-2',
  4: 'grid-cols-2 lg:grid-cols-4 xl:grid-cols-4',
  5: 'grid-cols-2 lg:grid-cols-5 xl:grid-cols-5 max-lg:*:first:col-span-2',
};

function Tiles({ tiles }: { tiles: readonly Tile[] }) {
  return (
    <FigureTiles className={`gap-3 ${GRID[tiles.length] ?? ''}`}>
      {tiles.map(({ label, value, note }) => (
        <FigureTile
          key={label}
          label={label}
          value={<span className="text-600 leading-heading font-semibold">{value}</span>}
          captions={note === undefined ? [] : [note]}
        />
      ))}
    </FigureTiles>
  );
}

const averageOf = (text: HomeText, minutes: number) =>
  minutes === 0 ? text('avgWaitShort') : text('avgWait', { n: minutes });

function queueTiles(text: HomeText, q: HomeQueue, zone: string, own: boolean): Tile[] {
  return [
    {
      label: text('queueWaiting'),
      value: q.waiting,
      note: q.avgWaitMinutes === null ? undefined : averageOf(text, q.avgWaitMinutes),
    },
    { label: text(own ? 'inRoom' : 'inRooms'), value: q.inRoom },
    {
      label: text('toCome'),
      value: q.toCome,
      note: q.nextAt === null ? undefined : text('next', { time: wallClock(q.nextAt, zone) }),
    },
    { label: text('done'), value: q.done },
    ...(own || q.noShow === null ? [] : [{ label: text('noShow'), value: q.noShow }]),
  ];
}

function NoShift({ onHours }: { onHours: (() => void) | null }) {
  const text = useHomeText();
  const common = useText();
  return (
    <WaitingNote
      icon="calendar"
      action={
        onHours && (
          <Button size="sm" onClick={onHours}>
            {common('navMyHours')}
          </Button>
        )
      }
    >
      {text('noShift')}
    </WaitingNote>
  );
}

/** The branch under a doctor's own tiles: names and numbers on one line. */
function BranchFigures({ tiles }: { tiles: readonly Tile[] }) {
  return (
    <ul
      data-slot="day-line"
      className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 rounded-surface border border-border-default bg-bg-surface px-4 py-3 text-data leading-body text-text-muted"
    >
      {tiles.map(({ label, value }) => (
        <li key={label} className="inline-flex items-baseline gap-2">
          {label}
          <b className="text-body font-semibold text-text-default tabular-nums">{value}</b>
        </li>
      ))}
    </ul>
  );
}

const Under = ({ caption, children }: { caption: string; children: ReactNode }) => (
  <div className="flex flex-col gap-3">
    <h3 className="m-0 text-caption leading-body font-normal text-text-muted">{caption}</h3>
    {children}
  </div>
);

export interface DayFigures {
  mine: HomeQueue | null;
  queue: HomeQueue | null;
  billing: HomeBilling | null;
  timeZone: string;
}

export function TodayFigures({
  day: { mine, queue, billing, timeZone },
  others,
  onHours,
}: {
  day: DayFigures;
  /** What the figures beside a doctor's own are of («الفرع كله»). */
  others: string;
  /** A doctor's own hours, where they open them. */
  onHours: (() => void) | null;
}) {
  const text = useHomeText();
  const idle = mine?.working === false && queue?.working !== true;
  const bills = billing && (
    <Tiles
      tiles={[
        { label: text('unpaidToday'), value: billing.unpaidToday, note: text('unpaidNote') },
        { label: text('openSessions'), value: billing.openSessions },
      ]}
    />
  );
  if (idle)
    return (
      <>
        <NoShift onHours={onHours} />
        {bills}
      </>
    );
  const mineTiles =
    mine &&
    (mine.working ? (
      <Tiles tiles={queueTiles(text, mine, timeZone, true)} />
    ) : (
      <NoShift onHours={onHours} />
    ));
  const tiles = queue?.working ? queueTiles(text, queue, timeZone, false) : null;
  return (
    <>
      {mineTiles && (queue ? <Under caption={text('mine')}>{mineTiles}</Under> : mineTiles)}
      {queue &&
        (mine ? (
          <Under caption={others}>
            {tiles ? <BranchFigures tiles={tiles} /> : <NoShift onHours={null} />}
          </Under>
        ) : tiles ? (
          <Tiles tiles={tiles} />
        ) : (
          <NoShift onHours={null} />
        ))}
      {bills}
    </>
  );
}

export function TodaySkeleton({ tiles }: { tiles: 2 | 4 | 5 }) {
  const text = useHomeText();
  return (
    <SkeletonGroup label={text('loadingToday')}>
      <div className={`grid gap-3 ${GRID[tiles] ?? ''}`}>
        {Array.from({ length: tiles }, (_, i) => (
          <Card key={i} className="p-4">
            <SkeletonText lines={2} />
          </Card>
        ))}
      </div>
    </SkeletonGroup>
  );
}

/** A part that could not be read, and the way to ask for it again. */
export function PartFailed({
  title,
  rest,
  onRetry,
}: {
  title: string;
  /** The rest of the page came. */
  rest: boolean;
  onRetry: () => void;
}) {
  const text = useHomeText();
  const common = useText();
  return (
    <Callout
      tone="danger"
      title={title}
      action={
        <Button size="sm" variant="secondary" onClick={onRetry}>
          {common('retry')}
        </Button>
      }
    >
      {text(rest ? 'restFresh' : 'tryAgain')}
    </Callout>
  );
}
