// «اتجاه العلامات» on «السجل السريري» (slice A-07-13; `A07Chart`; spec A-07 criterion 47): one vital
// at a time over its last readings, the patient's range as dashed lines, what was out of it filled.
// The numbers are read as text too: the newest beside the drawing, all of them by a screen reader.
import { cn, SegmentedControl, Select } from '@shifa/ui';
import { useState } from 'react';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { Nothing, Panel } from '../panel.tsx';
import { dateOn, useClinicalText } from '../text.ts';
import { plain } from '../vitals/model.ts';
import type { VitalTrend } from './data.ts';
import {
  BOX,
  CHOICE_UNIT,
  CHOICE_WORD,
  choicesOf,
  linesOf,
  type Plot,
  plotOf,
  readingsOf,
  type TrendChoice,
} from './trend.ts';

/** What the segmented switch holds without scrolling in the narrow column. */
const SEGMENTS = 4;

/** Systolic (and any single vital) in the brand's colour, diastolic in the muted one. */
const LINE_LOOK = (vital: string) =>
  vital === 'diastolic'
    ? { stroke: 'stroke-text-muted', fill: 'fill-text-muted' }
    : { stroke: 'stroke-brand-primary', fill: 'fill-brand-primary' };

function Drawing({ plot, words }: { plot: Plot; words: string }) {
  return (
    <svg
      viewBox={`0 0 ${String(BOX.width)} ${String(BOX.height)}`}
      role="img"
      aria-label={words}
      data-testid="trend"
      className="h-auto w-full max-w-(--shifa-width-80)"
    >
      {plot.limits.map(({ key, y }) => (
        <line
          key={key}
          x1="0"
          x2={BOX.width}
          y1={y}
          y2={y}
          strokeWidth="1"
          strokeDasharray="4 4"
          className="stroke-border-strong"
        />
      ))}
      {plot.lines.map(({ vital, dots }) => {
        const look = LINE_LOOK(vital);
        return (
          <g key={vital}>
            <polyline
              points={dots.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
              fill="none"
              strokeWidth="2"
              strokeLinejoin="round"
              className={look.stroke}
            />
            {dots.map((dot) => (
              <circle
                key={dot.key}
                cx={dot.x}
                cy={dot.y}
                r="3.5"
                strokeWidth="2"
                className={cn(look.stroke, dot.off ? look.fill : 'fill-bg-surface')}
              >
                <title>{dot.title}</title>
              </circle>
            ))}
          </g>
        );
      })}
      {plot.labels.map(({ key, x, words: label }) => (
        <text
          key={key}
          x={x}
          y={BOX.height - 2}
          textAnchor="middle"
          fontSize="12"
          direction="ltr"
          className="fill-text-muted"
        >
          {label}
        </text>
      ))}
    </svg>
  );
}

function Legend() {
  const text = useClinicalText();
  return (
    <span className="flex flex-wrap gap-4 text-caption leading-body text-text-muted">
      {(
        [
          ['systolic', 'vitalSystolicField'],
          ['diastolic', 'vitalDiastolicField'],
        ] as const
      ).map(([vital, word]) => (
        <span key={vital} className="inline-flex items-center gap-2">
          <svg viewBox="0 0 16 4" aria-hidden="true" className="h-1 w-4">
            <line
              x1="0"
              x2="16"
              y1="2"
              y2="2"
              strokeWidth="2"
              className={LINE_LOOK(vital).stroke}
            />
          </svg>
          {text(word)}
        </span>
      ))}
    </span>
  );
}

/** «الخط المتقطع أعلى المجال…»: the limits in numbers, as each choice has them. */
function useRangeWords(choice: TrendChoice, lines: readonly VitalTrend[]): string {
  const text = useClinicalText();
  const [first, second] = lines;
  if (choice === 'pressure') {
    const systolic = lines.find((l) => l.vital === 'systolic')?.high ?? null;
    const diastolic = lines.find((l) => l.vital === 'diastolic')?.high ?? null;
    if (systolic === null || diastolic === null || second === undefined) return '';
    return text('chartTrendPressure', { systolic: plain(systolic), diastolic: plain(diastolic) });
  }
  const low = first?.low ?? null;
  const high = first?.high ?? null;
  if (low === null || high === null) return '';
  return text('chartTrendRange', { low: plain(low), high: plain(high) });
}

function Trend({ choice, trends }: { choice: TrendChoice; trends: readonly VitalTrend[] }) {
  const text = useClinicalText();
  const lines = linesOf(trends, choice);
  const readings = readingsOf(lines);
  const plot = plotOf(lines);
  const range = useRangeWords(choice, lines);
  const last = readings.at(-1);
  const off = readings.filter((r) => r.off);
  const unit = CHOICE_UNIT[choice];
  if (last === undefined) return null;
  return (
    <>
      <p className="m-0 text-data leading-body">
        <span className="text-text-muted">{text('chartTrendLast')} </span>
        <bdi dir="ltr" className="font-semibold tabular-nums">
          {last.value} {unit}
        </bdi>
        <span className="text-text-muted"> · {dateOn(last.takenAt, DEFAULT_ZONE)}</span>
      </p>
      {plot === null ? (
        <Nothing>{text('chartTrendNone')}</Nothing>
      ) : (
        <>
          <Drawing
            plot={plot}
            words={text('chartTrendWords', {
              name: text(CHOICE_WORD[choice]),
              readings: readings
                .map((r) => `${dateOn(r.takenAt, DEFAULT_ZONE)} ${r.value}`)
                .join('، '),
            })}
          />
          {lines.length > 1 && <Legend />}
          {range !== '' && (
            <span className="text-caption leading-body text-text-muted">{range}</span>
          )}
          {/* A dot alone would say it by its look only. */}
          {off.length > 0 && (
            <span className="text-caption leading-body text-text-default">
              {text('chartTrendOff', {
                readings: off
                  .map((r) => `${r.value} (${dateOn(r.takenAt, DEFAULT_ZONE)})`)
                  .join('، '),
              })}
            </span>
          )}
        </>
      )}
    </>
  );
}

export function TrendCard({ trends }: { trends: readonly VitalTrend[] }) {
  const text = useClinicalText();
  const [asked, setAsked] = useState<string | null>(null);
  const choices = choicesOf(trends);
  const choice = choices.find((c) => c === asked) ?? choices[0];
  const items = choices.map((value) => ({ value, label: text(CHOICE_WORD[value]) }));
  const count = choice === undefined ? 0 : readingsOf(linesOf(trends, choice)).length;
  return (
    <Panel
      data-testid="chart-trend"
      title={text('chartTrend')}
      {...(choice === undefined ? {} : { caption: text('chartTrendCount', { count }) })}
    >
      {choice === undefined ? (
        <Nothing>{text('chartTrendNone')}</Nothing>
      ) : (
        <>
          {items.length > SEGMENTS ? (
            <Select
              label={text('chartTrendVital')}
              value={choice}
              items={items}
              onValueChange={setAsked}
            />
          ) : (
            items.length > 1 && (
              <SegmentedControl
                aria-label={text('chartTrendVital')}
                value={choice}
                items={items}
                onValueChange={setAsked}
              />
            )
          )}
          <Trend choice={choice} trends={trends} />
        </>
      )}
    </Panel>
  );
}
