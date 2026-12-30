// What a stop changes, before it is confirmed (slice B-02-08; design/screens/dental-plans/stop, stop-one,
// stop-mixed, stop-no-refund): the schedule cut from its end, the money paid too much, and the invoice
// before and after.
import { Badge, cn, Radio, RadioGroup } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import { Line, Pairs, ROW, ROWS } from '../plans/ask.tsx';
import type { PlanWords } from '../plans/place.ts';
import { Box } from './box.tsx';
import type { PlanAccount } from './plan-account.ts';
import { type CutRow, cutRows, type StopPreview } from './stop.ts';
import type { ExcessAs } from './use-stop.ts';
import { both, type ChargingText } from './words.ts';

interface Words {
  text: ChargingText;
  money: PlanWords['money'];
}
type StopPart = StopPreview['parts'][number];
const has = (m: { minor: string }) => BigInt(m.minor) > 0n;

/** «358 دولار و400 ل.ت»; empty: nothing was paid too much. */
export const excessOf = ({ parts }: StopPreview, money: PlanWords['money']): string =>
  both(parts.flatMap((p) => (has(p.excess) ? [money(p.excess)] : [])));

export function ExcessBox({
  preview,
  value,
  onChange,
  words: { text, money },
}: {
  preview: StopPreview;
  value: ExcessAs | null;
  onChange: (as: ExcessAs) => void;
  words: Words;
}) {
  const amount = excessOf(preview, money);
  const { mayRefund } = preview;
  return (
    <Box title={text('excessTitle', { amount })}>
      <RadioGroup
        label={text('excessWhat')}
        value={value}
        onValueChange={(as) => {
          onChange(as === 'refund' ? 'refund' : 'credit');
        }}
      >
        <Radio
          value="refund"
          disabled={!mayRefund}
          description={text(mayRefund ? 'refundHow' : 'refundNot')}
        >
          {text('refundNow', { amount })}
        </Radio>
        <Radio value="credit" description={text('keepHow')}>
          {text('keepCredit')}
        </Radio>
      </RadioGroup>
    </Box>
  );
}

function ScheduleRow({ row, words: { text, money } }: { row: CutRow; words: Words }) {
  const { dueDate, n, before, after, isPaid } = row;
  const isGone = !has(after);
  return (
    <li className={ROW} data-gone={isGone ? 'true' : undefined} data-testid="cut-row">
      <b className={cn('min-w-0 flex-1 font-semibold', isGone && 'text-text-muted line-through')}>
        {dueDate === null ? text('downOn') : text('installmentOn', { n, date: fullDate(dueDate) })}
      </b>
      {isPaid && <Badge tone="success">{text('paidBadge')}</Badge>}
      {isGone && <Badge>{text('removedBadge')}</Badge>}
      <span className="flex items-baseline gap-2 tabular-nums">
        {!isGone && before.minor !== after.minor && (
          <s className="text-caption text-text-muted">
            <bdi>{money(before)}</bdi>
          </s>
        )}
        <b className={cn('font-semibold', isGone && 'text-text-muted line-through')}>
          <bdi>{money(isGone ? before : after)}</bdi>
        </b>
      </span>
    </li>
  );
}

export function ScheduleBox({
  preview,
  account,
  words,
}: {
  preview: StopPreview;
  account: PlanAccount | undefined;
  words: Words;
}) {
  const { text } = words;
  const invoices = cutRows(preview, account);
  return (
    <Box title={text('scheduleTitle')}>
      {invoices.map(([id, rows]) => {
        const number = account?.invoices.find((i) => i.id === id)?.number;
        return (
          <div key={id} className="flex flex-col">
            {invoices.length > 1 && typeof number === 'string' && (
              <span className="text-caption leading-body text-text-muted">
                {text('invoiceOne', { number })}
              </span>
            )}
            <ul className={ROWS}>
              {rows.map((row) => (
                <ScheduleRow key={row.key} row={row} words={words} />
              ))}
            </ul>
          </div>
        );
      })}
      <Line icon="info">{text('scheduleHow')}</Line>
    </Box>
  );
}

export function PartSums({ part, words: { text, money } }: { part: StopPart; words: Words }) {
  const { before, reduction, after, paid, excess, left } = part;
  return (
    <Pairs
      rows={[
        [text('totalNow'), money(before), false],
        [text('reduction'), text('minus', { amount: money(reduction) }), false],
        [text('totalAfter'), money(after), true],
        [text('patientPaid'), money(paid), false],
        has(excess)
          ? [text('excess'), money(excess), true]
          : [text('leftAfter'), money(left), true],
      ]}
    />
  );
}

/** Its invoice by its number, when there is one alone; else the currency. */
export function partTitle(
  { currency }: StopPart,
  preview: StopPreview,
  account: PlanAccount | undefined,
  text: ChargingText,
): string {
  const ids = new Set(preview.versions.invoices.map((i) => i.id));
  const own = (account?.invoices ?? []).filter(
    (i) => ids.has(i.id) && i.due.currency === currency && i.number !== null,
  );
  const [one] = own;
  return own.length === 1 && one
    ? text('invoiceOne', { number: one.number ?? '' })
    : text('invoicesMany', { currency: text(`in_${currency}`) });
}
