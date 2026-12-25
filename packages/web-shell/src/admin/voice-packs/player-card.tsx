// The clip under review (slice A-10-05; drawing `A10VoicePacks`; spec A-10 criteria 9, 35, 43): what it
// should say, in large; «استمع», «صحيح» (closed until it sounded to its end) and «خطأ»; the same by
// keyboard while this card is focused, so a thousand clips are heard without a mouse. The keys work
// here only: single letters elsewhere belong to the person's own tools.

import { CHIME_KEY } from '@shifa/contracts';
import type { VoicePacksKey } from '@shifa/i18n';
import { Button, Checkbox, PlayButton, ToggleChip } from '@shifa/ui';
import { type KeyboardEvent, type RefObject, useId } from 'react';
import { type PackClip, usePacksText, type Verdict } from './data.ts';
import { clipName } from './words.ts';

export const WHYS = ['whyWords', 'whyCut', 'whyNoise', 'whySpeed'] as const;
export type Why = (typeof WHYS)[number];

const KIND = {
  base: 'kindBase',
  destinations: 'kindDestinations',
  low: 'kindLow',
  high: 'kindHigh',
} as const satisfies Record<PackClip['group'], VoicePacksKey>;

/** Digits as an Arabic keyboard writes them, too. */
const VERDICT_KEYS: Readonly<Record<string, Verdict>> = {
  '1': 'right',
  '١': 'right',
  '2': 'wrong',
  '٢': 'wrong',
};

export interface PlayerCardProps {
  card: RefObject<HTMLDivElement | null>;
  clip: PackClip | null;
  playing: boolean;
  durationMs: number | null;
  /** Sounded to its end since it was chosen. */
  heard: boolean;
  /** The listener's name is written. */
  named: boolean;
  busy: boolean;
  /** Marked wrong just now: asked what was wrong with it. */
  last: { clip: PackClip; why: Why | null } | null;
  onWhy: (why: Why | null) => void;
  auto: boolean;
  onAuto: (auto: boolean) => void;
  onPlay: () => void;
  onStop: () => void;
  onMark: (verdict: Verdict) => void;
  onNext: () => void;
}

export function PlayerCard(props: PlayerCardProps) {
  const text = usePacksText();
  const hint = useId();
  const { card, clip, playing, durationMs, heard, named, busy, last, auto } = props;
  const rightOff = !heard || !named || busy;
  const wrongOff = !named || busy;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (clip === null || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === ' ') {
      // A button inside keeps its own space.
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      if (playing) props.onStop();
      else props.onPlay();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      props.onNext();
      return;
    }
    const verdict = VERDICT_KEYS[event.key];
    if (verdict === undefined || event.repeat) return;
    event.preventDefault();
    if (verdict === 'right' ? !rightOff : !wrongOff) props.onMark(verdict);
  };
  const hearing = clip?.key === CHIME_KEY ? 'hintChime' : 'hintHeard';
  const said = text(!named ? 'hintReviewer' : heard ? hearing : 'hintListen');
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the keys of the review work on this card only.
    <div
      ref={card}
      role="group"
      tabIndex={0}
      aria-label={text('player')}
      aria-describedby={hint}
      data-testid="pack-player"
      data-clip={clip?.key}
      onKeyDown={onKeyDown}
      className="flex flex-col items-center gap-4 rounded-control bg-selection-subtle px-5 py-6 text-center focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
    >
      {clip === null ? (
        <>
          <span className="text-heading-sm leading-heading font-semibold">
            {text('nothingTitle')}
          </span>
          <span id={hint} className="text-caption leading-body text-text-muted">
            {text('nothingText')}
          </span>
        </>
      ) : (
        <>
          <span className="text-caption leading-body text-text-muted">
            {text(KIND[clip.group])}
          </span>
          <span
            data-testid="pack-clip-name"
            className="max-w-full text-display leading-heading font-bold break-words tabular-nums"
          >
            <bdi>{clipName(text, clip)}</bdi>
          </span>
          {clip.key !== CHIME_KEY && (
            <span className="text-heading-sm leading-heading font-semibold">«{clip.text}»</span>
          )}
          <PlayButton
            size="lg"
            playing={playing}
            playId={clip.sha256}
            durationMs={durationMs ?? undefined}
            {...(heard ? { label: text('listenAgain') } : {})}
            onPlay={props.onPlay}
            onStop={props.onStop}
          />
          <div className="grid w-full grid-cols-2 gap-3">
            <Button
              variant="primary"
              size="lg"
              startIcon="check"
              disabled={rightOff}
              aria-describedby={hint}
              onClick={() => {
                props.onMark('right');
              }}
            >
              {text('right')}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              startIcon="x"
              disabled={wrongOff}
              aria-describedby={hint}
              onClick={() => {
                props.onMark('wrong');
              }}
            >
              {text('wrong')}
            </Button>
          </div>
          <span id={hint} role="status" className="text-caption leading-body text-text-muted">
            {said}
          </span>
          {last && (
            <fieldset className="m-0 flex w-full flex-wrap items-center justify-center gap-2 rounded-input border-0 bg-bg-surface p-3">
              <legend className="sr-only">{text('why')}</legend>
              <span
                role="status"
                className="basis-full text-data leading-body font-medium text-text-default"
              >
                {text('hintWrong', { name: clipName(text, last.clip) })} {text('why')}
              </span>
              {WHYS.map((why) => (
                <ToggleChip
                  key={why}
                  pressed={last.why === why}
                  onClick={() => {
                    props.onWhy(last.why === why ? null : why);
                  }}
                >
                  {text(why)}
                </ToggleChip>
              ))}
            </fieldset>
          )}
          <Keys />
          <Checkbox checked={auto} onCheckedChange={props.onAuto}>
            {text('auto')}
          </Checkbox>
        </>
      )}
    </div>
  );
}

function Keys() {
  const text = usePacksText();
  const keys = [
    [text('keySpace'), text('keyListen')],
    ['1', text('right')],
    ['2', text('wrong')],
    ['←', text('keyNext')],
  ] as const;
  return (
    <ul
      aria-label={text('keys')}
      className="m-0 flex list-none flex-wrap justify-center gap-x-4 gap-y-2 p-0 text-caption leading-body text-text-muted max-md:hidden"
    >
      {keys.map(([key, does]) => (
        <li key={key} className="flex items-center gap-1">
          <kbd className="inline-block min-w-6 rounded-mark border border-border-strong bg-bg-surface px-2 text-center font-ui text-text-default">
            {key}
          </kbd>
          {does}
        </li>
      ))}
    </ul>
  );
}
