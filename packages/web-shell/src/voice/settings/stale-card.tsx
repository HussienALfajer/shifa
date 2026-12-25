// The card that asks which of two changes stays (slice A-10-05; drawing `A10Voice`, «عدّلها غيرك»; spec
// A-10 criterion 27): theirs beside this page's, and nothing they changed is lost either way.
import { Button, Card } from '@shifa/ui';
import { useId } from 'react';
import { useVoiceText, type VoiceText } from '../text.ts';
import type { DraftPeriod } from './draft.ts';
import type { StaleLine } from './stale.ts';

const periodsSaid = (text: VoiceText, periods: readonly DraftPeriod[]) =>
  periods.length === 0
    ? text('stalePeriodsNone')
    : periods
        .map((p) => {
          const span = { from: p.from ?? '', to: p.to ?? '' };
          return p.silent
            ? text('barSilent', span)
            : text('barPart', { ...span, volume: p.volume });
        })
        .join('، ');

/** What the line is of, and its two values in words; `mine` null: not touched here. */
function said(text: VoiceText, line: StaleLine, phraseText: (key: string) => string) {
  const phrase = (key: string | null) =>
    key === null ? text('roomNoPhrase') : `«${phraseText(key)}»`;
  const screen = (s: { speaks: boolean; correction: number }) =>
    s.speaks ? text('staleScreen', { correction: s.correction }) : text('showsOnly');
  switch (line.what) {
    case 'enabled':
      return {
        label: text('callTitle'),
        theirs: text(line.theirs ? 'on' : 'off'),
        mine: line.mine === null ? null : text(line.mine ? 'on' : 'off'),
      };
    case 'times': {
      const word = (n: number) => text(n === 2 ? 'twice' : 'once');
      return {
        label: text('times'),
        theirs: word(line.theirs),
        mine: line.mine === null ? null : word(line.mine),
      };
    }
    case 'volume': {
      const word = (volume: number) => text('percent', { volume });
      return {
        label: text('general'),
        theirs: word(line.theirs),
        mine: line.mine === null ? null : word(line.mine),
      };
    }
    case 'periods':
      return {
        label: text('periodsTitle'),
        theirs: periodsSaid(text, line.theirs),
        mine: line.mine === null ? null : periodsSaid(text, line.mine),
      };
    case 'room':
      return {
        label: `«${line.name}»`,
        theirs: phrase(line.theirs),
        mine: line.mine === false ? null : phrase(line.mine),
      };
    case 'screen':
      return {
        label: `«${line.name ?? text('window')}»`,
        theirs: screen(line.theirs),
        mine: line.mine === null ? null : screen(line.mine),
      };
  }
}

export function StaleCard({
  lines,
  time,
  phraseText,
  onKeep,
  onTake,
}: {
  lines: readonly StaleLine[];
  /** When they saved, on the branch's clock. */
  time: string;
  phraseText: (key: string) => string;
  onKeep: () => void;
  onTake: () => void;
}) {
  const text = useVoiceText();
  const title = useId();
  return (
    <Card>
      <section
        role="alert"
        aria-labelledby={title}
        data-testid="voice-stale"
        className="flex flex-col gap-3 p-(--shifa-card-padding)"
      >
        <h2 id={title} className="m-0 text-body leading-heading font-semibold">
          {text('staleTitle', { time })}
        </h2>
        <dl className="m-0 flex flex-col text-data leading-body">
          {lines.map((line) => {
            const { label, theirs, mine } = said(text, line, phraseText);
            return (
              <div
                key={'id' in line ? line.id : line.what}
                className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border-default py-2"
              >
                <dt className="w-(--shifa-width-37-5) shrink-0 text-text-muted">{label}</dt>
                <dd className="m-0 min-w-0 flex-1">
                  {text('staleTheirs', { value: theirs })}
                  {' · '}
                  {mine === null ? text('staleUntouched') : text('staleMine', { value: mine })}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" onClick={onKeep}>
            {text('staleKeep')}
          </Button>
          <Button variant="secondary" onClick={onTake}>
            {text('staleTake')}
          </Button>
        </div>
        <p className="m-0 text-caption leading-body text-text-muted">{text('staleNote')}</p>
      </section>
    </Card>
  );
}
