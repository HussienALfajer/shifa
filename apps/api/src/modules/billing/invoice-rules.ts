// The pure arithmetic of invoices lives in `@shifa/money` (`invoice.ts`; slice A-06-13 moved it
// there so the reception device prices an offline invoice exactly as the server does). The
// billing module keeps importing it from here.
export {
  baseTotalOf,
  convertedAtReceive as converted,
  type Discount,
  discountableOf,
  discountFits,
  discountOf,
  discountShare,
  equivalentsOf,
  type LineAmounts,
  type LineInput,
  lineAmounts,
  NoRateError,
  type Rates,
  type ReceiveRate,
  type Totals,
  tableOf,
  totalsOf,
} from '@shifa/money';
