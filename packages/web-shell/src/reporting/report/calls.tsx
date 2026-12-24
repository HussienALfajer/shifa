// «للاتصال» (slice A-12-05; drawing `A12Report`, states `plans` and `call`; spec A-12 criteria 15, 56):
// the installments, the oldest first, each with its patient's phone and the last call about it. The
// phone is on the page and in its `tel:` link only.
import { Badge, Button, Icon } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { telUrl } from '../../appointments/links.ts';
import { Panel } from '../../clinical/panel.tsx';
import { nationalPhone } from '../../patients/format.ts';
import { type Installment, reportsKey } from '../data.ts';
import {
  type Cell,
  cellText,
  countText,
  dayIn,
  type Group,
  isNothing,
  type Report,
  shortDay,
} from '../format.ts';
import { useWords } from '../frame.tsx';
import type { ReportingText } from '../text.ts';
import { CallDialog } from './call-dialog.tsx';
import type { OpenRows } from './tiles.tsx';

const FIRST = 12;

const RESULT = {
  promised: 'promised',
  no_answer: 'noAnswer',
  wrong_number: 'wrongNumber',
} as const;

function callText(
  text: ReportingText,
  zone: string,
  { result, promisedOn, at, byName }: NonNullable<Installment['lastCall']>,
): string {
  const said =
    promisedOn === null ? text(RESULT[result]) : text('promisedOn', { day: shortDay(promisedOn) });
  return [said, shortDay(dayIn(at, zone)), ...(byName ? [byName] : [])].join(' · ');
}

function StateBadge({
  installment,
  left,
  dueToday,
}: {
  installment: Installment;
  left: Cell | undefined;
  dueToday: boolean;
}) {
  const { text } = useWords();
  if (isNothing(left)) return <Badge tone="success">{text('installmentDone')}</Badge>;
  const { overdueDays: count } = installment;
  return count > 0 || dueToday ? (
    <Badge tone="warning">{text('overdueDays', { count, n: countText(count) })}</Badge>
  ) : (
    <Badge>{text('installmentAhead')}</Badge>
  );
}

function Line({
  report,
  group,
  installment,
  today,
  onOpen,
  onCall,
}: {
  report: Report;
  today: string;
  group: Group;
  installment: Installment;
  onOpen: OpenRows;
  onCall: (() => void) | null;
}) {
  const words = useWords();
  const { text } = words;
  const cell = (key: string) => group.values[report.columns.findIndex((c) => c.key === key)];
  const name = group.label === null || group.label === '' ? text('noName') : group.label;
  const { phone, lastCall } = installment;
  const [left, number, dueDate, paid] = [
    cell('remaining'),
    cell('number'),
    cell('dueDate'),
    cell('paid'),
  ];
  const { rowsKey } = group;
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-border-default px-4 py-3 last:border-b-0">
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col items-start gap-1">
        <div className="flex flex-wrap items-center gap-2 text-body leading-body tabular-nums">
          <b className="font-semibold">{name}</b>
          {rowsKey === null ? (
            <span>{cellText(words, left)}</span>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`${name}، ${cellText(words, left)}`}
              onClick={() => {
                onOpen(rowsKey, name);
              }}
            >
              {cellText(words, left)}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted tabular-nums">
          <StateBadge installment={installment} left={left} dueToday={dueDate?.date === today} />
          {lastCall && <Badge icon="phone">{callText(text, report.timeZone, lastCall)}</Badge>}
          <span>
            {[
              text('installmentInvoice', {
                n: cellText(words, number),
                day: cellText(words, dueDate),
              }),
              ...(isNothing(paid)
                ? []
                : [
                    text('installmentPaid', {
                      paid: cellText(words, paid),
                      due: cellText(words, cell('due')),
                    }),
                  ]),
            ].join(' · ')}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 max-md:w-full max-md:justify-between">
        {phone !== '' && (
          <a
            href={telUrl(phone)}
            aria-label={text('callPhone', { name, phone: nationalPhone(phone) })}
            className="inline-flex min-h-(--shifa-size-control-md) items-center gap-2 text-data text-brand-primary underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-border-focus"
          >
            <Icon name="phone" />
            <bdi dir="ltr">{nationalPhone(phone)}</bdi>
          </a>
        )}
        {onCall !== null && (
          <Button
            size="sm"
            variant="secondary"
            startIcon="pencil"
            aria-label={text('logCallFor', { name })}
            onClick={onCall}
          >
            {text('logCall')}
          </Button>
        )}
      </div>
    </li>
  );
}

export function Calls({
  tenantId,
  report,
  today,
  mayCall,
  onOpen,
}: {
  tenantId: string;
  report: Report;
  today: string;
  /** The server allows it, the connection is here, and it is no support session. */
  mayCall: boolean;
  onOpen: OpenRows;
}) {
  const { text } = useWords();
  const queryClient = useQueryClient();
  const [all, setAll] = useState(false);
  const [calling, setCalling] = useState<{ installment: Installment; name: string } | null>(null);
  // Paid while the page was open: out of the list at once, before the report is read again.
  const [paid, setPaid] = useState<ReadonlySet<string>>(new Set());
  const lines = report.groups.flatMap((group) =>
    group.installment && !paid.has(group.installment.id)
      ? [{ group, installment: group.installment }]
      : [],
  );
  const shown = all || lines.length <= FIRST + 3 ? lines : lines.slice(0, FIRST);
  const column = report.columns.findIndex((c) => c.key === 'remaining');
  const saved = (id: string, lastCall: NonNullable<Installment['lastCall']>) => {
    // The other figures are the same: the report is not worked out again for a call.
    queryClient.setQueriesData<Report>(
      { queryKey: [...reportsKey(tenantId), 'one', 'installments'] },
      (known) =>
        known && {
          ...known,
          groups: known.groups.map((g) =>
            g.installment?.id === id ? { ...g, installment: { ...g.installment, lastCall } } : g,
          ),
        },
    );
    setCalling(null);
  };
  return (
    <Panel title={text('callsTitle')} caption={text('callsText')} data-testid="calls">
      <ul className="m-0 flex list-none flex-col rounded-surface border border-border-default p-0">
        {shown.map(({ group, installment }) => (
          <Line
            key={group.key}
            report={report}
            group={group}
            installment={installment}
            today={today}
            onOpen={onOpen}
            onCall={
              mayCall && !isNothing(group.values[column])
                ? () => {
                    setCalling({ installment, name: group.label ?? '' });
                  }
                : null
            }
          />
        ))}
      </ul>
      {shown.length < lines.length && (
        <Button
          variant="secondary"
          onClick={() => {
            setAll(true);
          }}
        >
          {text('showRest', { n: countText(lines.length - shown.length) })}
        </Button>
      )}
      {report.rowCount > report.groups.length && (
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('cutText', {
            shown: countText(report.groups.length),
            all: countText(report.rowCount),
          })}
        </p>
      )}
      {calling !== null && (
        <CallDialog
          installment={calling.installment}
          name={calling.name}
          today={today}
          onSaved={(call) => {
            saved(calling.installment.id, call);
          }}
          onPaid={() => {
            setPaid((known) => new Set([...known, calling.installment.id]));
            void queryClient.invalidateQueries({ queryKey: reportsKey(tenantId) });
          }}
          onClose={() => {
            setCalling(null);
          }}
        />
      )}
    </Panel>
  );
}
