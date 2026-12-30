// «اتفاق تقسيط» while it is typed (slice B-02-08; design/screens/dental-plans/agree, agree-one, agree-gap):
// one invoice for each currency, its down payment and the days of its installments.
import { Button, Callout, DatePicker, DecimalField, NumberInput } from '@shifa/ui';
import { CURRENCY_SYMBOL, useBillingText } from '../../billing/text.ts';
import { Line, PAIR, ROW, ROWS } from '../plans/ask.tsx';
import { minorOf, type PlanWords } from '../plans/place.ts';
import { INSTALLMENTS, type Part, type Typed, UNTYPED } from './agreement.ts';
import { Box } from './box.tsx';
import type { ChargingText } from './words.ts';

function Check({ part, text, money, onEven }: CheckProps) {
  const { currency, total, gap, problem } = part;
  const sum = money(minorOf(currency, total));
  if (problem === null)
    return (
      <Line icon="check" good>
        {text('addsUp', { amount: sum })}
      </Line>
    );
  // The field of the down payment says these itself.
  if (problem !== 'gap' && problem !== 'empty') return null;
  const amount = money(minorOf(currency, gap < 0n ? -gap : gap));
  return (
    <Callout
      tone="danger"
      title={
        problem === 'empty' ? text('gapEmpty') : text(gap > 0n ? 'gapShort' : 'gapOver', { amount })
      }
      action={
        <Button size="sm" onClick={onEven}>
          {text('shareEvenly')}
        </Button>
      }
    >
      {text('gapText', { amount: sum })}
    </Callout>
  );
}
interface CheckProps {
  part: Part;
  text: ChargingText;
  money: PlanWords['money'];
  onEven: () => void;
}

export function Schedule({
  part,
  typed,
  today,
  text,
  money,
  onType,
}: {
  part: Part;
  typed: Typed;
  today: string;
  text: ChargingText;
  money: PlanWords['money'];
  onType: (next: Typed) => void;
}) {
  const billing = useBillingText();
  const { currency, total, down, rows, problem } = part;
  const symbol = billing(CURRENCY_SYMBOL[currency]);
  const isDown = problem === 'downTooMuch' || problem === 'downIsAll' || problem === 'downNotRead';
  return (
    <Box
      data-testid="agreement-part"
      title={text(`invoiceIn_${currency}`)}
      end={
        <b className="text-heading-sm leading-heading font-bold tabular-nums">
          <bdi>{money(minorOf(currency, total))}</bdi>
        </b>
      }
    >
      <div className={PAIR}>
        <DecimalField
          label={text('downToday')}
          unit={symbol}
          scale={2}
          value={down}
          error={isDown ? text(problem, { amount: money(minorOf(currency, total)) }) : undefined}
          onValueChange={(next) => {
            // The field tells its first value too: only what is changed is typed.
            if (next !== down) onType({ ...typed, down: next, amounts: {} });
          }}
        />
        <NumberInput
          label={text('installmentsAfter')}
          min={INSTALLMENTS.min}
          max={INSTALLMENTS.max}
          value={typed.count}
          onValueChange={(count) => {
            if (count === typed.count) return;
            const isIn =
              count !== null &&
              Number.isInteger(count) &&
              count >= INSTALLMENTS.min &&
              count <= INSTALLMENTS.max;
            onType({ ...typed, count: isIn ? count : null, amounts: {} });
          }}
        />
      </div>
      {!isDown && (
        <ul className={ROWS}>
          {rows.map((row, i) => {
            const n = i + 1;
            return (
              <li key={n} className={ROW} data-testid="agreement-row">
                <DatePicker
                  className="min-w-0 flex-1 basis-(--shifa-width-37-5) md:max-w-(--shifa-width-60)"
                  label={text('installment', { n })}
                  min={today}
                  value={row.dueDate}
                  onValueChange={(date) => {
                    onType({ ...typed, dates: { ...typed.dates, [i]: date } });
                  }}
                />
                <DecimalField
                  className="w-(--shifa-width-37-5) max-md:self-end"
                  aria-label={text('installmentAmount', { n, currency: symbol })}
                  unit={symbol}
                  scale={2}
                  value={row.amount}
                  onValueChange={(amount) => {
                    if (amount === row.amount) return;
                    // What the others hold stays as it is seen: only this one changes.
                    const seen = Object.fromEntries(rows.map((r, at) => [at, r.amount]));
                    onType({ ...typed, amounts: { ...seen, [i]: amount } });
                  }}
                />
              </li>
            );
          })}
        </ul>
      )}
      <Check
        {...{ part, text, money }}
        onEven={() => {
          onType({ ...typed, count: typed.count ?? UNTYPED.count, amounts: {}, dates: {} });
        }}
      />
    </Box>
  );
}
