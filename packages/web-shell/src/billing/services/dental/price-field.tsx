// A treatment's price beside its name, as in the picker and in many prices at once (slice B-02-03;
// design/screens/dental-plans/list-pick).
import { CURRENCIES, type Currency } from '@shifa/money';
import { DecimalField, SegmentedControl } from '@shifa/ui';
import type { PlansText } from '../../../clinical/plans/words.ts';
import { type BillingText, CURRENCY_SYMBOL } from '../../text.ts';

export interface TypedPrice {
  /** As typed, in major units. */
  price: string;
  currency: Currency;
}
/** The dollar first, as treatments are priced here (the approved drawing). */
export const PRICED_IN: readonly Currency[] = [...CURRENCIES].reverse();

export const currencyItems = (billing: BillingText) =>
  PRICED_IN.map((c) => ({ value: c, label: billing(CURRENCY_SYMBOL[c]) }));

export function PriceField({
  name,
  value,
  onChange,
  disabled = false,
  text,
  billing,
}: {
  name: string;
  value: TypedPrice;
  onChange: (next: TypedPrice) => void;
  disabled?: boolean;
  text: PlansText;
  billing: BillingText;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DecimalField
        className="w-(--shifa-width-24)"
        aria-label={text('priceOf', { name })}
        placeholder={text('price')}
        scale={2}
        size="sm"
        disabled={disabled}
        value={value.price}
        onValueChange={(price) => {
          onChange({ ...value, price });
        }}
      />
      <SegmentedControl
        aria-label={text('currencyOf', { name })}
        items={currencyItems(billing)}
        disabled={disabled}
        value={value.currency}
        onValueChange={(next) => {
          onChange({ ...value, currency: next as Currency });
        }}
      />
    </div>
  );
}
