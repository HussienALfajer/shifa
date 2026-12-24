// The calls of «سجل النداءات» (slice A-10-05; drawing `A10CallLog`): a table on a computer, the same
// cells gathered under the number on a tablet and a phone.
import { Badge, cn, SoundResult } from '@shifa/ui';
import type { ReactNode } from 'react';
import { wallClock } from '../../appointments/time.ts';
import { useVoiceText } from '../text.ts';
import { type LogRow, saidOf } from './rows.ts';

const ROW = 'grid grid-cols-6 gap-x-4 gap-y-1 border-t border-border-default py-3 lg:grid-cols-12';

export function LogTable({
  rows,
  own,
  voiceEnabled,
  zone,
}: {
  rows: readonly LogRow[];
  /** A doctor's own calls: no doctor column. */
  own: boolean;
  voiceEnabled: boolean;
  zone: string;
}) {
  const text = useVoiceText();
  const heads: [string, string][] = [
    [text('logAt'), 'lg:col-span-1'],
    [text('logNumber'), 'lg:col-span-1'],
    [text('logTo'), own ? 'lg:col-span-3' : 'lg:col-span-2'],
    ...(own ? [] : [[text('logDoctor'), 'lg:col-span-2'] satisfies [string, string]]),
    [text('logBy'), own ? 'lg:col-span-3' : 'lg:col-span-2'],
    [text('logResults'), 'lg:col-span-4'],
  ];
  const cell = (at: number, className: string, children: ReactNode) => (
    <span role="cell" className={cn('min-w-0', className, heads[at]?.[1])}>
      {children}
    </span>
  );
  const last = heads.length - 1;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a grid on a computer, a card a line on a phone.
    <div
      role="table"
      aria-label={text('logTable')}
      data-testid="call-log"
      className="rounded-surface border border-border-default bg-bg-surface px-4 text-data leading-body"
    >
      <div role="row" className={cn(ROW, 'border-t-0 text-caption text-text-muted max-lg:sr-only')}>
        {heads.map(([label, span]) => (
          <span key={label} role="columnheader" className={span}>
            {label}
          </span>
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={row.id}
          role="row"
          data-testid="call-row"
          data-undone={row.undone || undefined}
          className={cn(ROW, row.undone && 'text-text-muted')}
        >
          {cell(0, 'col-span-1 tabular-nums text-text-muted', <bdi>{wallClock(row.at, zone)}</bdi>)}
          {cell(
            1,
            'col-span-1 text-heading-sm leading-heading font-semibold tabular-nums',
            <bdi className={row.undone ? 'line-through' : undefined}>{row.number}</bdi>,
          )}
          {cell(
            2,
            'col-span-4 flex flex-wrap items-center gap-2',
            <>
              <span className="min-w-0 break-words">{row.destination}</span>
              {(row.undone || row.kind === 'recall') && (
                <Badge tone="neutral">{text(row.undone ? 'logUndone' : 'logRecall')}</Badge>
              )}
            </>,
          )}
          {!own && cell(3, 'col-span-3 break-words max-lg:text-caption', row.doctorName)}
          {cell(
            own ? 3 : 4,
            'col-span-3 break-words text-text-muted max-lg:text-caption',
            row.calledBy ?? '',
          )}
          {cell(
            last,
            'col-span-full flex flex-col gap-2',
            saidOf(text, row, voiceEnabled).map((said) => (
              <span key={said.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {said.kind !== null && <SoundResult result={said.kind} />}
                {said.screen !== undefined && (
                  <span className="text-caption text-text-muted">
                    {said.screen ?? text('window')}
                  </span>
                )}
                {said.note !== null && (
                  <span className="basis-full text-caption text-text-muted">{said.note}</span>
                )}
              </span>
            )),
          )}
        </div>
      ))}
    </div>
  );
}
