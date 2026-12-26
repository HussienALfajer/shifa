// «أوقات بصوت مختلف» on «الصوت» (slice A-10-05; drawing `A10Voice`; spec A-10 criteria 25, 38): up to
// four daily times with their own volume or silent, checked while they are typed by the rules the
// server applies too; the day bar under them.
import { VOICE_RULES } from '@shifa/contracts';
import { Button, Checkbox, cn, Icon, IconButton, TimeInput, VolumeSlider } from '@shifa/ui';
import { useId, useRef } from 'react';
import { Panel } from '../../clinical/panel.tsx';
import type { QueueVoice } from '../data.ts';
import { useVoiceText } from '../text.ts';
import { DayBar } from './day-bar.tsx';
import {
  type Draft,
  type DraftPeriod,
  newPeriod,
  type Patch,
  type PeriodProblem,
  periodProblems,
} from './draft.ts';

const PROBLEM = {
  periods_overlap: 'periodOverlaps',
  period_empty: 'periodEmpty',
  too_many_periods: 'periodTooMany',
  incomplete: 'periodIncomplete',
} as const satisfies Record<PeriodProblem, string>;

function PeriodRow({
  period,
  place,
  problem,
  said,
  locked,
  set,
  remove,
}: {
  period: DraftPeriod;
  /** 1 for the first. */
  place: number;
  problem: PeriodProblem | undefined;
  /** The problem's words stand here (once for two periods that overlap). */
  said: boolean;
  locked: boolean;
  set: (change: Partial<DraftPeriod>) => void;
  remove: () => void;
}) {
  const text = useVoiceText();
  const error = useId();
  return (
    <li
      aria-label={text('period', { place })}
      data-testid="voice-period"
      data-problem={problem}
      className={cn(
        'grid grid-cols-6 items-end gap-x-4 gap-y-2 border-t border-border-default py-3 md:flex md:flex-wrap',
        problem !== undefined && 'border-s-4 border-s-status-danger-solid ps-3',
      )}
    >
      <TimeInput
        className="col-span-3 md:w-(--shifa-width-37-5) md:shrink-0"
        label={text('from')}
        value={period.from}
        disabled={locked}
        onValueChange={(from) => {
          set({ from });
        }}
      />
      <TimeInput
        className="col-span-3 md:w-(--shifa-width-37-5) md:shrink-0"
        label={text('to')}
        value={period.to}
        disabled={locked}
        onValueChange={(to) => {
          set({ to });
        }}
      />
      <div className="col-span-5 flex min-h-(--shifa-size-target-min) flex-wrap items-center gap-3 md:min-w-0 md:flex-1 md:flex-nowrap">
        <Checkbox
          checked={period.silent}
          disabled={locked}
          onCheckedChange={(silent) => {
            set({ silent });
          }}
        >
          {text('silent')}
        </Checkbox>
        {!period.silent && (
          <VolumeSlider
            className="basis-(--shifa-width-60) grow md:basis-0"
            label={text('periodVolume', { place })}
            value={period.volume}
            disabled={locked}
            {...(said ? { 'aria-describedby': error } : {})}
            onValueChange={(volume) => {
              set({ volume });
            }}
          />
        )}
      </div>
      <IconButton
        className="justify-self-end"
        icon="trash"
        label={text('periodRemove', { place })}
        variant="ghost"
        disabled={locked}
        onClick={remove}
      />
      {problem !== undefined && said && (
        <p
          id={error}
          role="alert"
          className="col-span-full m-0 md:basis-full flex items-start gap-2 text-data leading-body text-status-danger-fg"
        >
          <Icon name="warning" />
          <span>{text(PROBLEM[problem])}</span>
        </p>
      )}
    </li>
  );
}

export function PeriodsCard({
  draft,
  put,
  locked,
  applies,
  zone,
  now,
}: {
  draft: Draft;
  put: (change: Patch) => void;
  locked: boolean;
  applies: QueueVoice['now'];
  zone: string;
  now: number;
}) {
  const text = useVoiceText();
  const made = useRef(0);
  const { periods } = draft;
  const problems = periodProblems(periods);
  const lastOverlap = periods.findLast((p) => problems.get(p.key) === 'periods_overlap')?.key;
  return (
    <Panel
      data-testid="voice-periods"
      title={text('periodsTitle')}
      caption={text('periodsText', { max: VOICE_RULES.periodsMax })}
      action={
        <Button
          variant="secondary"
          startIcon="plus"
          disabled={locked || periods.length >= VOICE_RULES.periodsMax}
          onClick={() => {
            made.current += 1;
            put({ periods: [...periods, newPeriod(periods, `new-${String(made.current)}`)] });
          }}
        >
          {text('periodAdd')}
        </Button>
      }
    >
      {periods.length === 0 ? (
        <p className="m-0 text-data leading-body text-text-muted">{text('periodsNone')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {periods.map((period, i) => {
            const problem = problems.get(period.key);
            return (
              <PeriodRow
                key={period.key}
                period={period}
                place={i + 1}
                problem={problem}
                said={problem !== 'periods_overlap' || period.key === lastOverlap}
                locked={locked}
                set={(change) => {
                  put({
                    periods: periods.map((p) => (p.key === period.key ? { ...p, ...change } : p)),
                  });
                }}
                remove={() => {
                  put({ periods: periods.filter((p) => p.key !== period.key) });
                }}
              />
            );
          })}
        </ul>
      )}
      <DayBar draft={draft} applies={applies} zone={zone} now={now} />
    </Panel>
  );
}
