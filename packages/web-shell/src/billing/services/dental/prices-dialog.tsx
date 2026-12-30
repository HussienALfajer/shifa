// Many prices at once (slice B-02-03; design/screens/dental-plans/list; spec B-02a criterion 3): those without
// one first. Only what changed is sent, all of it or none.
import { DENTAL_SERVICE_RULES } from '@shifa/contracts';
import { Button, Callout, cn } from '@shifa/ui';
import { useState } from 'react';
import { Ask, ROW, ROWS } from '../../../clinical/plans/ask.tsx';
import { perWord, usePlansText } from '../../../clinical/plans/words.ts';
import { useWrite } from '../../../patient-app/use-write.ts';
import { useShell } from '../../../providers.tsx';
import type { Service } from '../../setup-data.ts';
import { useBillingText } from '../../text.ts';
import { majorText, toMinor } from '../draft.ts';
import { PriceField, type TypedPrice } from './price-field.tsx';

const { pricesMax: MAX } = DENTAL_SERVICE_RULES;
/** «120», and «47.50» where there are cents. */
const typedOf = (s: Service): TypedPrice => ({
  price: s.price === null ? '' : majorText(s.price.minor, s.currency).replace(/\.00$/, ''),
  // One picked without a price has a currency nobody chose yet.
  currency: s.price === null ? 'USD' : s.currency,
});

export function PricesDialog({
  list,
  onSaved,
  onReload,
  onClose,
}: {
  list: readonly Service[];
  onSaved: (count: number) => void;
  onReload: () => void;
  onClose: () => void;
}) {
  const text = usePlansText();
  const billing = useBillingText();
  const { shell } = useShell();
  const { busy, send } = useWrite();
  // As they stood when it was opened: a row does not move while its price is typed.
  const [rows] = useState(() => list.toSorted((a, b) => Number(!!a.price) - Number(!!b.price)));
  const [typed, setTyped] = useState<Readonly<Record<string, TypedPrice>>>({});
  const [problem, setProblem] = useState<'stale' | 'lost' | 'other' | null>(null);
  const changed = rows.flatMap((s) => {
    const next = typed[s.id];
    if (next === undefined) return [];
    const was = typedOf(s);
    // Emptied again: as it was not touched.
    if (next.price.trim() === '' && s.price === null) return [];
    if (next.price === was.price && next.currency === was.currency) return [];
    return [{ id: s.id, expectVersion: s.version, ...next }];
  });
  const isWrong = changed.some((r) => toMinor(r.price, r.currency) === null);
  const save = async () => {
    const prices = changed.map(({ price, ...row }) => ({
      ...row,
      price: toMinor(price, row.currency) ?? '',
    }));
    const result = await send('prices', prices, (commandId) =>
      shell.api.PUT('/billing/services/prices', { body: { commandId, rows: prices } }),
    );
    if (result.kind === 'ok') onSaved(prices.length);
    else if (result.kind === 'noAnswer') setProblem('lost');
    else setProblem(result.code === 'stale' ? 'stale' : 'other');
  };
  return (
    <Ask
      title={text('pricesTitle')}
      about={text('pricesText')}
      wide
      ok={text('savePrices')}
      off={changed.length === 0 || isWrong || changed.length > MAX || problem === 'stale'}
      busy={busy !== null}
      onOk={() => void save()}
      onClose={onClose}
      text={text}
    >
      <ul className={ROWS}>
        {rows.map((s) => (
          <li key={s.id} className={cn(ROW, 'justify-between')}>
            <span className="flex min-w-0 flex-col">
              <b className="font-semibold">{s.name}</b>
              {changed.some((r) => r.id === s.id && toMinor(r.price, r.currency) === null) && (
                <span role="status" className="text-caption leading-body text-status-danger-fg">
                  {text('priceWrong', { example: '120' })}
                </span>
              )}
              {s.price !== null && (typed[s.id]?.currency ?? s.currency) !== s.currency && (
                <span className="text-caption leading-body text-text-muted">
                  {text('currencyClears')}
                </span>
              )}
              {s.dental !== null && (
                <span className="text-caption leading-body text-text-muted">
                  {text('perOf', { per: perWord(text, s.dental.per) })}
                </span>
              )}
            </span>
            <PriceField
              name={s.name}
              value={typed[s.id] ?? typedOf(s)}
              disabled={busy !== null}
              onChange={(next) => {
                setProblem((was) => (was === 'stale' ? was : null));
                const now = typed[s.id] ?? typedOf(s);
                // The price it has is of the other currency; one that was just typed is not.
                const isOld = s.price !== null && now.price === typedOf(s).price;
                const isBack = s.price !== null && next.currency === s.currency && now.price === '';
                let { price } = next;
                if (next.currency !== now.currency) {
                  if (isOld) price = '';
                  else if (isBack) ({ price } = typedOf(s));
                }
                setTyped({ ...typed, [s.id]: { ...next, price } });
              }}
              text={text}
              billing={billing}
            />
          </li>
        ))}
      </ul>
      {changed.length > MAX && <Callout tone="warning">{text('pricesMax', { max: MAX })}</Callout>}
      {problem === 'stale' && (
        <Callout
          tone="warning"
          title={text('pricesStaleTitle')}
          action={
            <Button size="sm" onClick={onReload}>
              {text('reload')}
            </Button>
          }
        >
          {text('pricesStaleText')}
        </Callout>
      )}
      {problem === 'lost' && (
        <Callout tone="danger" title={text('notSavedTitle')}>
          {text('notSavedText')}
        </Callout>
      )}
      {problem === 'other' && <Callout tone="danger">{text('refusedOther')}</Callout>}
    </Ask>
  );
}
