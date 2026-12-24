// How much is taken at once, a row of the line's editor (slice A-08-06; `A08Prescription` state
// `editor`; spec A-08 criteria 6, 8), and the row every choice of the editor sits in.
import { doseText } from '@shifa/clinical-templates/instruction';
import { acceptedDecimal, DecimalField, Select, ToggleChip } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { type Dose, type DoseUnit, type DraftLine, unitsOf } from './model.ts';
import { type RxText, unitWord } from './text.ts';

/** `label`: the row's name at its start; the group is named by it. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-col gap-2 @lg:grid @lg:grid-cols-6 @lg:gap-3"
    >
      <span aria-hidden="true" className="text-data leading-heading font-semibold @lg:pt-2">
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap items-end gap-2 @lg:col-span-5">{children}</div>
    </div>
  );
}

export const NUMBER = 'w-full max-w-(--shifa-width-60)';

/** The amounts offered as one press; none where the number says little by itself. */
const AMOUNTS: Partial<Record<DoseUnit, readonly number[]>> = {
  ml: [2.5, 5, 10],
  tablet: [0.5, 1, 2],
  capsule: [1, 2],
  drop: [1, 2],
  puff: [1, 2],
  spray: [1, 2],
  sachet: [1, 2],
  suppository: [1],
  injection: [1],
};

/** A dose is a decimal above zero to three places, kept as it was typed and never rounded. */
const RULES = { scale: 3, min: '0.001', max: '999999' };
const amountOf = (typed: string): string | null => {
  const accepted = acceptedDecimal(typed, RULES);
  return accepted === null || accepted === '' ? null : String(Number(accepted));
};

/** No steppers: a step rounds what is typed to its own multiples. */
function AmountField({
  amount,
  onAmount,
  ...field
}: {
  label: string;
  unit?: string;
  amount: string | null;
  onAmount: (amount: string | null) => void;
}) {
  const [typed, setTyped] = useState(amount ?? '');
  return (
    <DecimalField
      {...field}
      {...RULES}
      // As typed («2.», or refused) while that says the dose there is.
      value={amountOf(typed) === amount ? typed : (amount ?? '')}
      onValueChange={(next) => {
        setTyped(next);
        onAmount(amountOf(next));
      }}
      className={NUMBER}
    />
  );
}

export function AmountRow({
  text,
  line,
  dose,
  set,
}: {
  text: RxText;
  line: DraftLine;
  dose: Dose;
  set: (part: Partial<Dose>) => void;
}) {
  const drug = line.drug;
  const units = drug === null ? [] : unitsOf(drug);
  const { unit } = dose;
  // A layer has no number, except a patch, which is counted.
  const counts = unit !== null && (unit !== 'application' || drug?.form === 'patch');
  if (!counts && units.length < 2) return null;
  const word =
    unit === null || unit === 'application' ? undefined : unitWord(text, unit, drug?.form);
  const amount = dose.amount === null ? null : Number(dose.amount);
  return (
    <Row label={text('dose')}>
      {counts && (
        <AmountField
          // Refused words of one unit say nothing of another.
          key={unit}
          label={text('doseOne')}
          {...(word === undefined ? {} : { unit: word })}
          amount={dose.amount}
          onAmount={(next) => {
            if (next !== dose.amount) set({ amount: next });
          }}
        />
      )}
      {units.length > 1 && (
        <Select
          label={text('doseUnit')}
          value={unit}
          items={units.map((u) => ({ value: u, label: unitWord(text, u, drug?.form) }))}
          onValueChange={(value) => {
            const next = units.find((u) => u === value);
            // The same number of another unit is another dose.
            if (next !== undefined && next !== unit) set({ unit: next, amount: null });
          }}
          className={NUMBER}
        />
      )}
      {counts &&
        (AMOUNTS[unit] ?? []).map((n) => (
          <ToggleChip
            key={n}
            pressed={amount === n}
            onClick={() => {
              set({ amount: String(n) });
            }}
          >
            {doseText({ amount: String(n), unit }, drug?.form)}
          </ToggleChip>
        ))}
    </Row>
  );
}
