// The day's volume from midnight to midnight, and what applies now and why (slice A-10-05; drawing
// `A10Voice`; spec A-10 criterion 38): of what is on the page, saved or not. A mute from the board is
// said instead, because it is stronger than both.
import { voiceAt } from '@shifa/contracts';
import { cn } from '@shifa/ui';
import { minutesOf, timeOf, wallClock } from '../../appointments/time.ts';
import type { QueueVoice } from '../data.ts';
import { useVoiceText } from '../text.ts';
import { type Draft, wholePeriods } from './draft.ts';

const DAY = 1440;
const TICKS = ['00:00', '06:00', '12:00', '18:00', '24:00'];
const share = (minutes: number) => `${String((minutes / DAY) * 100)}%`;

/** The volume the page's settings give at `now` in the zone. */
export function volumeNow(draft: Draft, zone: string, now: number) {
  const minute = minutesOf(wallClock(now, zone));
  const rules = { volume: draft.volume, periods: wholePeriods(draft.periods) };
  return { minute, ...voiceAt(rules, minute) };
}

export function DayBar({
  draft,
  applies,
  zone,
  now,
}: {
  draft: Draft;
  /** What the server says of now: a mute is only known from it. */
  applies: QueueVoice['now'];
  zone: string;
  now: number;
}) {
  const text = useVoiceText();
  const rules = { volume: draft.volume, periods: wholePeriods(draft.periods) };
  const { minute, volume, source, minutesLeft } = volumeNow(draft, zone, now);
  const muted =
    applies.source === 'mute' && applies.until !== null && Date.parse(applies.until) > now
      ? applies.until
      : null;
  const said =
    muted !== null
      ? text('nowMuted', { time: wallClock(muted, zone) })
      : volume === null
        ? minutesLeft === null
          ? text('nowSilentAlways')
          : text('nowSilent', { time: timeOf((minute + minutesLeft) % DAY) })
        : text(source === 'period' ? 'nowPeriod' : 'nowGeneral', { volume });
  const cuts = [
    ...new Set([0, DAY, ...rules.periods.flatMap((p) => [minutesOf(p.from), minutesOf(p.to)])]),
  ].sort((a, b) => a - b);
  const parts = cuts.slice(0, -1).map((from, i) => ({
    from,
    to: cuts[i + 1] ?? DAY,
    volume: voiceAt(rules, from).volume,
  }));
  const spoken = parts
    .map((p) => {
      const span = { from: timeOf(p.from), to: timeOf(p.to) };
      return p.volume === null
        ? text('barSilent', span)
        : text('barPart', { ...span, volume: p.volume });
    })
    .join('، ');
  return (
    <div className="flex flex-col gap-2" data-testid="voice-day">
      <p className="m-0 text-data leading-body">
        {text('nowAt', { time: timeOf(minute) })} <b className="font-semibold">{said}</b>
      </p>
      <div>
        <div
          role="img"
          aria-label={`${text('barLabel')}: ${spoken}`}
          className="relative flex h-12 items-end rounded-t-input border-b border-border-strong bg-bg-surface-raised"
        >
          {parts.map((p) => (
            <span
              key={p.from}
              data-volume={p.volume ?? 'silent'}
              className={cn(
                'block border-t-2',
                p.volume === null
                  ? 'border-border-strong'
                  : 'border-brand-primary bg-selection-strong',
              )}
              style={{ width: share(p.to - p.from), height: `${String(p.volume ?? 0)}%` }}
            />
          ))}
          <span
            className="absolute inset-y-0 w-0.5 bg-status-danger-solid"
            style={{ insetInlineStart: share(minute) }}
          />
        </div>
        <div
          aria-hidden="true"
          className="flex justify-between text-caption tabular-nums text-text-muted"
        >
          {TICKS.map((tick) => (
            <bdi key={tick}>{tick}</bdi>
          ))}
        </div>
      </div>
    </div>
  );
}
