// «العملة» (slice A-12-05; spec A-12 criterion 2): the currency the totals are shown in. The clinic's
// base is named beside it, for whoever may read the billing settings.
import { Select } from '@shifa/ui';
import { CURRENCY_NAME } from '../../billing/text.ts';
import type { Currency } from '../filters.ts';
import { type ReportsPlace, useBaseCurrency, useWords } from '../frame.tsx';

const ALL: readonly Currency[] = ['USD', 'SYP', 'TRY'];

export function CurrencySelect({
  place,
  value,
  disabled,
  onChange,
}: {
  place: ReportsPlace;
  value: Currency;
  disabled: boolean;
  onChange: (currency: Currency) => void;
}) {
  const { text, money } = useWords();
  const base = useBaseCurrency(place);
  return (
    <Select
      className="min-w-(--shifa-width-37-5) max-md:flex-1"
      label={text('currency')}
      value={value}
      disabled={disabled}
      items={ALL.map((c) => {
        const name = money(CURRENCY_NAME[c]);
        return { value: c, label: c === base ? text('currencyBase', { name }) : name };
      })}
      onValueChange={(next) => {
        const picked = ALL.find((c) => c === next);
        if (picked !== undefined) onChange(picked);
      }}
    />
  );
}
