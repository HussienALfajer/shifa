// «الأسعار والخدمات»'s list and a service's price history (slice A-06-10 checkpoint 3;
// `A06PriceList`; improvement 20): each service with its code, currency, price, its branches' own
// prices («كالعيادة» when none), the appointment types it starts and its state; the name opens
// it. The history: who changed what and when, newest first; issued invoices keep their price.
import type { Currency } from '@shifa/money';
import { Badge, Button } from '@shifa/ui';
import { formatPrice } from '../format.ts';
import { fullDay } from '../settings/side-cards.tsx';
import type { Service, ServiceChange } from '../setup-data.ts';
import { CURRENCY_SHORT, CURRENCY_SYMBOL, useBillingText } from '../text.ts';

const LIST = new Intl.ListFormat('ar', { type: 'unit', style: 'narrow' });
const cell = 'border-b border-border-default px-3 py-2 text-start align-top whitespace-nowrap';

interface TableProps {
  items: readonly Service[];
  branchName: (id: string) => string;
  typeName: (id: string) => string | null;
  onOpen: (id: string) => void;
}

export function ServiceTable({ items, branchName, typeName, onOpen }: TableProps) {
  const text = useBillingText();
  const heads = [
    'colService',
    'colCode',
    'colCurrency',
    'colPrice',
    'colBranchPrice',
    'colTypes',
    'colState',
  ] as const;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-data">
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h} scope="col" className={`${cell} font-semibold text-text-muted`}>
                {text(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((s) => {
            const types = s.appointmentTypeIds.map(typeName).filter((n): n is string => n !== null);
            return (
              <tr key={s.id}>
                <td className={cell}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onOpen(s.id);
                    }}
                  >
                    {s.name}
                  </Button>
                </td>
                <td className={cell}>
                  <bdi>{s.code ?? '—'}</bdi>
                </td>
                <td className={cell}>{text(CURRENCY_SHORT[s.currency])}</td>
                <td className={`${cell} tabular-nums`}>
                  {s.price === null
                    ? '—'
                    : `${formatPrice(s.price)} ${text(CURRENCY_SYMBOL[s.currency])}`}
                </td>
                <td className={cell}>
                  {s.branchPrices.length === 0
                    ? text('sameAsClinic')
                    : s.branchPrices.map((b) => (
                        <div key={b.branchId} className="tabular-nums">
                          {`${branchName(b.branchId)}: ${formatPrice(b.price)} ${text(
                            CURRENCY_SYMBOL[b.price.currency],
                          )}`}
                        </div>
                      ))}
                </td>
                <td className={cell}>
                  {types.length === 0 ? text('noTypes') : LIST.format(types)}
                </td>
                <td className={cell}>
                  <Badge tone={s.active ? 'success' : 'neutral'}>
                    {text(s.active ? 'filterActive' : 'filterInactive')}
                  </Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** One change of a service's price, currency, branch price or state, as a line. */
function changeLine(
  text: ReturnType<typeof useBillingText>,
  c: ServiceChange,
  branchName: (id: string) => string,
): string {
  const symbol = (m: { currency: Currency } | null) =>
    m === null ? '' : text(CURRENCY_SYMBOL[m.currency]);
  const amount = (m: ServiceChange['from']) => (m === null ? '' : formatPrice(m));
  switch (c.kind) {
    case 'created':
      return text('changeCreated', { to: amount(c.to), symbol: symbol(c.to) });
    case 'price':
      return text('changePrice', { from: amount(c.from), to: amount(c.to), symbol: symbol(c.to) });
    case 'currency':
      return text('changeCurrency', {
        from: c.from === null ? '' : text(CURRENCY_SHORT[c.from.currency]),
        to: c.to === null ? '' : text(CURRENCY_SHORT[c.to.currency]),
      });
    case 'branch_price': {
      const branch = branchName(c.branchId ?? '');
      if (c.to === null) return text('changeBranchEnd', { branch });
      if (c.from === null) {
        return text('changeBranchSet', { branch, to: amount(c.to), symbol: symbol(c.to) });
      }
      return text('changeBranch', {
        branch,
        from: amount(c.from),
        to: amount(c.to),
        symbol: symbol(c.to),
      });
    }
    case 'deactivated':
      return text('changeDeactivated');
    case 'reactivated':
      return text('changeReactivated');
  }
}

export function ServiceHistory({
  history,
  branchName,
}: {
  history: readonly ServiceChange[];
  branchName: (id: string) => string;
}) {
  const text = useBillingText();
  return (
    <section aria-label={text('historyTitle')} className="flex flex-col gap-2">
      <h3 className="m-0 text-heading-xs font-semibold">{text('historyTitle')}</h3>
      <p className="m-0 text-caption text-text-muted">{text('historyCardSub')}</p>
      {history.length === 0 ? (
        <p className="m-0 text-caption text-text-muted">{text('noHistory')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {history.map((c, i) => (
            <li key={`${c.at}-${String(i)}`} className="flex flex-col gap-0.5">
              <span className="text-caption text-text-muted">
                {c.byName === null ? fullDay(c.at) : `${fullDay(c.at)} · ${c.byName}`}
              </span>
              <span className="text-data tabular-nums">{changeLine(text, c, branchName)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
