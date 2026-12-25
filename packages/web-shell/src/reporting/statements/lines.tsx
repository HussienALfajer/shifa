// «ما قُبض من أعماله» (slice A-12-06; drawings `A12Statements`, `A12MyStatement`): each amount
// collected with its lab cost, percentage, share and what the patient paid in their own currency.
// The first lines are here; the button brings every one.
import { Button, Callout, ReportTable, type ReportTableCell } from '@shifa/ui';
import { useState } from 'react';
import { useBelowDesktop, useIsPhone } from '../../auth/media.ts';
import { Panel } from '../../clinical/panel.tsx';
import { countText, dayText, moneyText, NONE } from '../format.ts';
import { useWords } from '../frame.tsx';
import type { Statement } from './data.ts';
import { isZero, useStatementsText } from './words.ts';

const FIRST = { phone: 5, wide: 10 } as const;
/** A button that shows three lines is not worth a press. */
const SLACK = 3;

export function LinesCard({
  statement: s,
  own,
  online,
  readAll,
}: {
  statement: Statement;
  own: boolean;
  online: boolean;
  /** Reads the lines that are not here yet; false when they did not come. */
  readAll: () => Promise<boolean>;
}) {
  const words = useWords();
  const text = useStatementsText();
  const phone = useIsPhone();
  const narrow = useBelowDesktop() && !phone;
  const [all, setAll] = useState(false);
  const [failed, setFailed] = useState(false);
  if (s.lineCount === 0) return null;
  const whole = s.nextCursor === null;
  const first = phone ? FIRST.phone : FIRST.wide;
  const shown = (all && whole) || s.lineCount <= first + SLACK ? s.lines : s.lines.slice(0, first);
  const left = s.lineCount - shown.length;
  const title = text(own ? 'mineLines' : 'linesTitle');
  // A tablet shows the first columns and scrolls to the rest: the share is among the first there.
  const share = <T,>(cells: readonly T[]): T[] =>
    narrow ? [...cells.slice(-2, -1), ...cells.slice(0, -2), ...cells.slice(-1)] : [...cells];
  return (
    <Panel
      title={title}
      caption={text('linesText', { count: s.lineCount, n: countText(s.lineCount) })}
      data-testid="lines"
    >
      <ReportTable
        caption={title}
        columns={[
          text('colPatient'),
          ...share([
            text('colDay'),
            text('colCollected'),
            text('colLab'),
            text('colPct'),
            text('colShare'),
            text('colOwn'),
          ]),
        ]}
        cap={shown.length}
        rows={shown.map((l, at) => ({
          // A receipt may pay one invoice's service twice: its place tells them apart.
          key: `${l.receiptId}${String(at)}`,
          label: l.patientName ?? text('noPatient'),
          sub: l.service,
          cells: share<ReportTableCell>([
            { text: dayText(l.on) },
            { text: moneyText(words, l.collected) },
            { text: isZero(l.labCost) ? NONE : moneyText(words, l.labCost), tone: 'muted' },
            l.pct === null
              ? { text: text('stateNoRule'), tone: 'warning' }
              : { text: text('percent', { n: l.pct }), tone: 'muted' },
            { text: moneyText(words, l.share), tone: 'strong' },
            { text: moneyText(words, l.own), tone: 'muted' },
          ]),
        }))}
      />
      {failed && <Callout tone="warning">{text('linesFailed')}</Callout>}
      {left > 0 && (
        <Button
          variant="secondary"
          className="self-start max-md:self-stretch"
          disabled={!whole && !online}
          onClick={async () => {
            setFailed(false);
            if (whole || (await readAll())) setAll(true);
            else setFailed(true);
          }}
        >
          {text('linesRest', { n: countText(left) })}
        </Button>
      )}
    </Panel>
  );
}
