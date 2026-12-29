// The parts of the dark room (`told-room.tsx`): what is said of a tooth, the ways to look at the mouth, and
// the way through what is told.
import type { Told } from '@shifa/dental-chart';
import {
  atTime,
  NEAREST,
  nearer,
  type ToldLook,
  type ToldTime,
  VIEWS,
  type ViewName,
} from '@shifa/mouth';
import { Button, cn } from '@shifa/ui';
import { type RefObject, useEffect, useState } from 'react';
import { type DentalText, listed } from './text.ts';
import { toldKey } from './told-dialog.tsx';

/** Another step of the zoom, by a button. */
const STEP = 1.35;
export const PILL = 'rounded-pill whitespace-nowrap';
const NAMES = Object.keys(VIEWS) as ViewName[];
const TIMES = ['now', 'both', 'after'] as const satisfies readonly ToldTime[];
const EDGE = {
  caries: 'border-clinical-finding',
  planned: 'border-clinical-planned',
} as const satisfies Record<Told['tone'], string>;

export interface Room {
  readonly look: ToldLook;
  readonly setLook: (change: Partial<ToldLook>) => void;
  readonly text: DentalText;
}

/** The whole screen for the patient; the same button gives it back. */
export function FullScreen({ of, text }: { of: RefObject<HTMLElement | null>; text: DentalText }) {
  const [isFull, setFull] = useState(false);
  useEffect(() => {
    const listen = () => {
      setFull(document.fullscreenElement !== null);
    };
    document.addEventListener('fullscreenchange', listen);
    return () => {
      document.removeEventListener('fullscreenchange', listen);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);
  if (!document.fullscreenEnabled) return null;
  return (
    <Button
      className={PILL}
      aria-pressed={isFull}
      onClick={() => {
        // Refused by the browser: the room stays as it is.
        void (isFull ? document.exitFullscreen() : of.current?.requestFullscreen())?.catch(
          () => undefined,
        );
      }}
    >
      {text(isFull ? 'roomFullEnd' : 'roomFull')}
    </Button>
  );
}

/** On a phone the story, its buttons and «التالي» fit under the drawing. */
const SLIM = 'max-md:px-2 max-md:text-data';
const pressed = (on: boolean, more = '') => ({
  'aria-pressed': on,
  className: cn(PILL, more, on && 'border-brand-primary font-bold text-brand-primary'),
});

export function Views({ look, setLook, text }: Room) {
  return (
    <fieldset
      aria-label={text('roomViews')}
      className="m-0 flex min-w-0 flex-wrap justify-center gap-2 border-0 p-0"
    >
      {NAMES.map((name) => {
        const turn = VIEWS[name];
        const isOn = !look.byHand && look.turn.yaw === turn.yaw && look.turn.jaw === turn.jaw;
        return (
          <Button
            key={name}
            {...pressed(isOn)}
            onClick={() => {
              setLook({ turn: { ...turn }, byHand: false, spin: false });
            }}
          >
            {text(`view_${name}`)}
          </Button>
        );
      })}
      <Button
        {...pressed(look.clear)}
        onClick={() => {
          setLook({ clear: !look.clear });
        }}
      >
        {text('roomDeep')}
      </Button>
    </fieldset>
  );
}

/** Turning, coming nearer and going back to the first look, always in reach. */
export function Turner({ look, setLook, text }: Room) {
  return (
    <fieldset
      aria-label={text('roomTurn')}
      className="z-1 m-0 flex min-w-0 flex-wrap justify-center gap-2 border-0 p-0 max-md:gap-1 lg:absolute lg:top-3 lg:end-3 lg:flex-col"
    >
      <Button
        {...pressed(look.spin, SLIM)}
        onClick={() => {
          setLook({ spin: !look.spin, byHand: true });
        }}
      >
        {look.spin ? (
          text('roomSpinStop')
        ) : (
          <>
            {text('roomSpin')} <bdi dir="ltr">360°</bdi>
          </>
        )}
      </Button>
      <Button
        className={cn(PILL, SLIM)}
        disabled={look.zoom >= NEAREST}
        onClick={() => {
          setLook({ zoom: nearer(look.zoom, STEP) });
        }}
      >
        {text('roomNearer')} <span aria-hidden="true">+</span>
      </Button>
      <Button
        className={cn(PILL, SLIM)}
        disabled={look.zoom <= 1}
        onClick={() => {
          setLook({ zoom: nearer(look.zoom, 1 / STEP) });
        }}
      >
        {text('roomFarther')} <span aria-hidden="true">−</span>
      </Button>
      <Button
        className={cn(PILL, SLIM)}
        disabled={!look.byHand && look.zoom === 1}
        onClick={() => {
          setLook({ turn: { ...VIEWS.front }, zoom: 1, spin: false, byHand: false });
        }}
      >
        {text('roomReset')}
      </Button>
    </fieldset>
  );
}

export function Story({
  story,
  look,
  setLook,
  isFlat,
  text,
}: Room & { story: Told; isFlat: boolean }) {
  const { after } = story;
  const { time, open } = look;
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-3">
      <div aria-live="polite" className="min-w-0 flex-1 basis-(--shifa-width-80)">
        <h2 className="told-title m-0 font-bold text-brand-primary">
          {story.title}{' '}
          <small className="text-heading-sm font-medium text-text-muted">{story.place}</small>
        </h2>
        {(time !== 'after' || after === null) && story.now !== '' && (
          <p className="told-words m-0">{story.now}</p>
        )}
        {after !== null && (time !== 'now' || story.now === '') && (
          <p className="told-words m-0">{after}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 max-md:gap-2">
        {after !== null && (
          <fieldset
            aria-label={text('roomTimes')}
            className="m-0 flex gap-1 rounded-surface border border-border-default bg-bg-surface-raised p-1"
          >
            {TIMES.map((t) => (
              <Button
                key={t}
                variant="ghost"
                aria-pressed={time === t}
                className={cn(
                  SLIM,
                  time === t &&
                    'bg-text-default font-bold text-bg-app hover:bg-text-default hover:text-bg-app',
                )}
                onClick={() => {
                  setLook(atTime(look, story, t));
                }}
              >
                {text(`time_${t}`)}
              </Button>
            ))}
          </fieldset>
        )}
        {!isFlat && (
          <Button
            {...pressed(open, SLIM)}
            onClick={() => {
              setLook({ open: !open });
            }}
          >
            {text(story.roots ? 'roomDeep' : 'roomInside')}
          </Button>
        )}
      </div>
    </div>
  );
}

/** What was told, once more in short: what is found, and what is done about it. */
export function Summary({
  list,
  wide,
  text,
}: {
  list: readonly Told[];
  wide: readonly string[];
  text: DentalText;
}) {
  const row = 'flex flex-col gap-0.5 border-s-4 ps-3';
  return (
    <div aria-live="polite" data-testid="told-summary" className="flex min-h-0 flex-col gap-3">
      <h2 className="told-title m-0 font-bold text-brand-primary">{text('roomSummary')}</h2>
      <ul className="told-summary m-0 list-none p-0">
        {list.map((t) => (
          <li key={toldKey(t)} className={cn(row, EDGE[t.tone])}>
            <b className="font-semibold">
              {t.place}{' '}
              <small className="font-normal text-text-muted">
                {text('toothShort', { number: String(t.tooth) })}
              </small>
            </b>
            <span>{t.after ?? t.now}</span>
          </li>
        ))}
        {wide.length > 0 && (
          <li className={cn(row, EDGE.planned)}>
            <b className="font-semibold">{text('roomWhole')}</b>
            <span>{`${listed(wide)}.`}</span>
          </li>
        )}
      </ul>
    </div>
  );
}

export function Play({
  list,
  at,
  isEnded,
  isFlat,
  text,
  onStory,
}: {
  list: readonly Told[];
  /** The one that is told; -1: the whole mouth. */
  at: number;
  isEnded: boolean;
  isFlat: boolean;
  text: DentalText;
  /** Null: the whole mouth; past the last one it is the end. */
  onStory: (at: number | null) => void;
}) {
  if (list.length === 0)
    return (
      <p className="m-0 text-center text-heading-sm leading-body">
        {text(isFlat ? 'roomNoneFlat' : 'roomNone')}
      </p>
    );
  const last = at === list.length - 1;
  return (
    <div className="told-play flex items-center justify-center gap-3 max-md:flex-wrap">
      <Button
        className={PILL}
        disabled={at <= 0}
        onClick={() => {
          onStory(at - 1);
        }}
      >
        {text('roomBefore')}
      </Button>
      <div className="flex min-w-0 flex-wrap justify-center gap-2 max-md:order-first max-md:w-full max-md:flex-nowrap max-md:justify-start max-md:overflow-x-auto max-md:pb-1">
        {list.map((t, i) => (
          <Button
            key={toldKey(t)}
            aria-label={listed([String(t.tooth), t.title, t.place])}
            aria-pressed={i === at}
            className={cn(
              'min-w-12 shrink-0 border-b-4 px-2 font-bold tabular-nums',
              t.tone === 'caries' ? 'border-b-clinical-finding' : 'border-b-clinical-planned',
              i === at && 'bg-text-default text-bg-app hover:bg-text-default',
            )}
            onClick={() => {
              onStory(i);
            }}
          >
            {t.tooth}
          </Button>
        ))}
      </div>
      <Button
        variant="primary"
        className={PILL}
        onClick={() => {
          onStory(at + 1);
        }}
      >
        {text(at < 0 ? (isEnded ? 'roomAgain' : 'roomStart') : last ? 'roomEnd' : 'roomNext')}
      </Button>
      {at >= 0 && (
        <Button
          className={PILL}
          onClick={() => {
            onStory(null);
          }}
        >
          {text('roomWhole')}
        </Button>
      )}
    </div>
  );
}
