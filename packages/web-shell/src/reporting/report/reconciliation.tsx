// «المقبوض بعملاته» and «من المقبوض إلى التحصيل» (slice A-12-05; drawing `A12Report`; spec A-12
// criteria 4, 9): the money as it came, never one currency added to another, and the server's own
// check of where it went. What does not add up is shown, never hidden.
import type { ReportingKey } from '@shifa/i18n';
import { Badge, Button } from '@shifa/ui';
import type { ReactNode } from 'react';
import { CURRENCY_NAME } from '../../billing/text.ts';
import { Nothing, Panel } from '../../clinical/panel.tsx';
import { isNothing, moneyText, type Report } from '../format.ts';
import { useWords } from '../frame.tsx';
import type { OpenRows } from './tiles.tsx';

function Line({
  label,
  strong = false,
  children,
}: {
  label: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 ${
        strong ? 'border-t border-border-strong pt-2 font-semibold' : ''
      }`}
    >
      <dt className="min-w-0">{label}</dt>
      <dd className="m-0 shrink-0 font-medium tabular-nums">{children}</dd>
    </div>
  );
}

const LINES = 'm-0 flex flex-col gap-2 text-data leading-body';

const PARTS = [
  ['reconCollected', 'collected'],
  ['reconCreditAdded', 'creditAdded'],
  ['reconCreditUsed', 'creditUsed'],
  ['reconCreditRefunded', 'creditRefunded'],
  ['reconRounding', 'rounding'],
] as const satisfies readonly (readonly [ReportingKey, string])[];

export function MoneyReceived({ report, onOpen }: { report: Report; onOpen: OpenRows }) {
  const words = useWords();
  const { text, money } = words;
  const { figures, reconciliation: r } = report;
  const received = figures.find((f) => f.key === 'received');
  if (!received && !r) return null;
  const rowsKey = received?.rowsKey ?? null;
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      {received && (
        <Panel title={text('ownTitle')} caption={text('ownText')}>
          {received.own.length === 0 ? (
            <Nothing>{text('ownNone')}</Nothing>
          ) : (
            <dl className={LINES}>
              {received.own.map((m) => (
                <Line key={m.currency} label={money(CURRENCY_NAME[m.currency])}>
                  {moneyText(words, m)}
                </Line>
              ))}
            </dl>
          )}
          {rowsKey !== null && !isNothing(received.value) && (
            <div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onOpen(rowsKey, text('received'));
                }}
              >
                {text('ownRows')}
              </Button>
            </div>
          )}
        </Panel>
      )}
      {r && (
        <Panel
          title={text('reconTitle')}
          caption={text('reconText')}
          action={r.ok && <Badge tone="success">{text('reconOk')}</Badge>}
          data-testid="reconciliation"
        >
          <dl className={LINES}>
            {PARTS.map(([word, key]) => (
              <Line key={key} label={text(word)}>
                {moneyText(words, r[key])}
              </Line>
            ))}
            <Line label={text(r.ok ? 'reconReceived' : 'reconRecorded')} strong>
              {moneyText(words, r.received)}
            </Line>
            {!r.ok && (
              <div className="flex items-baseline justify-between gap-4 font-semibold text-status-danger-text">
                <dt>{text('reconDifference')}</dt>
                <dd className="m-0 tabular-nums">{moneyText(words, r.difference)}</dd>
              </div>
            )}
          </dl>
        </Panel>
      )}
    </div>
  );
}
