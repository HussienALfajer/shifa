// «إغلاقات الصناديق» (slice A-12-05; drawing `A12Report`, state `sessions`; spec A-12 criteria 23, 24):
// a line for each closed drawer with its currencies side by side, never one set against another.
// The server answers a line for each drawer and currency; here they are only laid side by side.
import { Badge, Button, Callout, ReportTable, type ReportTableCell, ToggleChip } from '@shifa/ui';
import { useState } from 'react';
import { formatPrice } from '../../billing/format.ts';
import { useBillingPrint } from '../../billing/print/use-print.tsx';
import { CURRENCY_SHORT } from '../../billing/text.ts';
import { Nothing, Panel } from '../../clinical/panel.tsx';
import type { Currency } from '../filters.ts';
import { cellText, countText, type Group, moneyText, NONE, type Report } from '../format.ts';
import { useWords } from '../frame.tsx';
import type { OpenRows } from './tiles.tsx';

const ORDER: readonly Currency[] = ['SYP', 'TRY', 'USD'];

interface Closing {
  sessionId: string;
  /** Its first line: the day, the cashier and the branch are the same in all. */
  line: Group;
  lines: Partial<Record<Currency, Group>>;
  differs: boolean;
  late: boolean;
  approver: string | null;
}

const valueOf = (report: Report, group: Group, key: string) =>
  group.values[report.columns.findIndex((c) => c.key === key)];

const isOff = (report: Report, group: Group): boolean =>
  Number(valueOf(report, group, 'difference')?.money?.minor ?? 0) !== 0;

/** The drawers of the report's lines, in their order. */
export function closingsOf(report: Report): Closing[] {
  const found = new Map<string, Closing>();
  for (const group of report.groups) {
    const cut = group.key.lastIndexOf(':');
    const sessionId = group.key.slice(0, cut);
    const currency = ORDER.find((c) => c === group.key.slice(cut + 1));
    if (currency === undefined) continue;
    const closing = found.get(sessionId) ?? {
      sessionId,
      line: group,
      lines: {},
      differs: false,
      late: false,
      approver: null,
    };
    closing.lines[currency] = group;
    closing.differs ||= isOff(report, group);
    closing.late ||= (valueOf(report, group, 'lateMovements')?.count ?? 0) > 0;
    closing.approver ??= valueOf(report, group, 'approver')?.text ?? null;
    found.set(sessionId, closing);
  }
  return [...found.values()];
}

export function SessionsTable({
  report,
  mayPrint,
  onOpen,
}: {
  report: Report;
  /** The Z report of another's drawer: whoever approves drawers, and no support session. */
  mayPrint: boolean;
  onOpen: OpenRows;
}) {
  const words = useWords();
  const { text, money } = words;
  const prints = useBillingPrint();
  const [failed, setFailed] = useState(false);
  const closings = closingsOf(report);
  const attention = closings.filter((c) => c.differs || c.late);
  const [every, setEvery] = useState<boolean | null>(null);
  // Nothing to look at: all of them at once.
  const all = every ?? attention.length === 0;
  const shown = all ? closings : attention;
  const currencies = ORDER.filter((c) => closings.some((s) => s.lines[c] !== undefined));

  const cellOf = (closing: Closing, currency: Currency): ReportTableCell => {
    const group = closing.lines[currency];
    const difference = group && valueOf(report, group, 'difference')?.money;
    if (!group || !difference) return { text: NONE, tone: 'muted' };
    // The column names the currency.
    const bare = (key: string) => {
      const amount = valueOf(report, group, key)?.money;
      return amount ? formatPrice(amount) : NONE;
    };
    const sub = text('sessionsMath', { expected: bare('expected'), counted: bare('counted') });
    if (!isOff(report, group)) return { text: text('sessionsMatch'), sub, tone: 'muted' };
    const short = difference.minor.startsWith('-');
    const amount = moneyText(words, { ...difference, minor: difference.minor.replace('-', '') });
    const { rowsKey } = group;
    return {
      text: text(short ? 'sessionsShort' : 'sessionsOver', { amount }),
      sub,
      tone: 'warning',
      ...(rowsKey === null
        ? {}
        : {
            onOpen: () => {
              onOpen(rowsKey, [nameOf(closing), money(CURRENCY_SHORT[currency])].join(' · '));
            },
          }),
    };
  };
  const nameOf = ({ line }: Closing) =>
    [cellText(words, valueOf(report, line, 'countedOn')), line.label ?? text('noName')].join(' · ');
  return (
    <>
      <div role="group" aria-label={text('show')} className="flex flex-wrap items-center gap-2">
        <span aria-hidden="true" className="text-caption text-text-muted">
          {text('show')}
        </span>
        <ToggleChip
          pressed={!all}
          onClick={() => {
            setEvery(false);
          }}
        >
          {text('sessionsAttention', { n: countText(attention.length) })}
        </ToggleChip>
        <ToggleChip
          pressed={all}
          onClick={() => {
            setEvery(true);
          }}
        >
          {text('sessionsAll', { n: countText(closings.length) })}
        </ToggleChip>
      </div>
      {failed && <Callout tone="danger">{text('sessionsZFailed')}</Callout>}
      <Panel title={text('sessionsTitle')} titleHidden>
        {shown.length === 0 ? (
          <Nothing>{text('sessionsNone')}</Nothing>
        ) : (
          <ReportTable
            key={String(all)}
            caption={text('sessionsTitle')}
            columns={[
              text('sessionsHead'),
              ...currencies.map((c) => money(CURRENCY_SHORT[c])),
              text('sessionsApprover'),
              ...(mayPrint ? [text('sessionsZ')] : []),
            ]}
            rows={shown.map((closing) => ({
              key: closing.sessionId,
              label: nameOf(closing),
              sub: valueOf(report, closing.line, 'branch')?.text,
              ...(closing.late
                ? { badge: <Badge tone="warning">{text('sessionsLate')}</Badge> }
                : {}),
              cells: [
                ...currencies.map((c) => cellOf(closing, c)),
                {
                  text:
                    closing.approver ??
                    text(closing.differs ? 'sessionsNoApprover' : 'sessionsNotNeeded'),
                  // A small difference needs no approval, and the report does not say which do.
                  tone: 'muted' as const,
                },
                ...(!mayPrint
                  ? []
                  : [
                      {
                        text: text('sessionsZOpen'),
                        content: (
                          <Button
                            size="sm"
                            variant="ghost"
                            startIcon="printer"
                            aria-label={text('sessionsZOf', { name: nameOf(closing) })}
                            onClick={async () => {
                              setFailed(false);
                              setFailed(!(await prints.z(closing.sessionId, '80')));
                            }}
                          >
                            {text('sessionsZOpen')}
                          </Button>
                        ),
                      },
                    ]),
              ],
            }))}
            note={
              report.rowCount > report.groups.length
                ? text('cutText', {
                    shown: countText(report.groups.length),
                    all: countText(report.rowCount),
                  })
                : text('sessionsNote')
            }
          />
        )}
      </Panel>
    </>
  );
}
