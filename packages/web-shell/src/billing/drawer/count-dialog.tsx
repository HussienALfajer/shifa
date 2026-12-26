// «إغلاق الصندوق» (slice A-06-12; drawing `A06Drawer` states `counting` and `result`; criterion
// 24; gap 31; improvement 16; OD-220): the blind count per currency, any currency by notes
// (criterion 46; one currency's notes at a time, the Syrian pound first; the field then shows their sum), saved once with a `commandId`
// kept until answered; then the result per currency from the answer (counted, expected, the
// difference, above the threshold or not), never netted. Above the threshold, or with cash the
// offline sync brought after an earlier count (criterion 24), the session went to «بانتظار الموافقة»
// with the count itself: the cashier writes no note (OD-220) and closes with «تمّ».
import { type Currency, majorToMinor } from '@shifa/money';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  NumberInput,
  SegmentedControl,
} from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import type { BillingContext } from '../data.ts';
import type { BillingFailure } from '../errors.ts';
import { timeIn } from '../format.ts';
import { fieldOf, minorOf } from '../pay/amounts.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { CurrencyCards } from './cards.tsx';
import { type CountCurrencyInput, drawerWrites, type Session } from './drawer-data.ts';
import { DrawerProblem } from './drawer-problem.tsx';
import { aboveNames } from './drawer-view.ts';

/** The currency whose notes show first when the branch has it (improvement 16). */
const FIRST_BY_NOTES: Currency = 'SYP';

export function CountDialog({
  sessionId,
  context,
  currencies,
  onCounted,
  onClose,
}: {
  sessionId: string;
  context: BillingContext;
  currencies: readonly Currency[];
  /** The session as the count left it (read again by the page). */
  onCounted: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const { shell } = useShell();
  const [commandId] = useState(() => crypto.randomUUID());
  const [values, setValues] = useState<Record<string, number | null>>({});
  const [notes, setNotes] = useState<Record<string, number | null>>({});
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Session | null>(null);
  const notesOf = (c: Currency): string[] =>
    [...(context.cashUnits.find((u) => u.currency === c)?.notes ?? [])].sort(
      (a, b) => Number(b) - Number(a),
    );
  const withNotes = currencies.filter((c) => notesOf(c).length > 0);
  const [shown, setShown] = useState<Currency | undefined>(() =>
    withNotes.includes(FIRST_BY_NOTES) ? FIRST_BY_NOTES : withNotes[0],
  );
  const quantity = (c: Currency, n: string) => Math.trunc(notes[`${c}:${n}`] ?? 0);
  const countedOf = (c: Currency) => notesOf(c).filter((n) => quantity(c, n) > 0);
  const byNotes = (c: Currency) => countedOf(c).length > 0;
  const notesMinor = (c: Currency) =>
    countedOf(c).reduce((sum, n) => sum + majorToMinor(c, n) * BigInt(quantity(c, n)), 0n);
  const minorOfCurrency = (c: Currency): bigint | null =>
    byNotes(c) ? notesMinor(c) : values[c] === 0 ? 0n : minorOf(c, values[c]);
  const ready = currencies.every((c) => minorOfCurrency(c) !== null);

  const send = async () => {
    setBusy(true);
    const counts: CountCurrencyInput[] = currencies.map((currency) =>
      byNotes(currency)
        ? {
            currency,
            notes: countedOf(currency)
              .sort((a, b) => Number(a) - Number(b))
              .map((note) => ({ note, quantity: quantity(currency, note) })),
          }
        : { currency, amount: String(minorOfCurrency(currency) ?? 0n) },
    );
    const outcome = await drawerWrites(shell.api).count(sessionId, commandId, counts);
    setBusy(false);
    if (outcome.ok) {
      setFailure(null);
      setResult(outcome.data);
      onCounted();
    } else setFailure(outcome.failure);
  };

  const close = () => {
    onClose();
  };

  if (result !== null) {
    const above = aboveNames(text, result.perCurrency);
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent
          title={text('resultTitle')}
          description={text('resultSub', {
            time: timeIn(result.countedAt ?? new Date().toISOString(), context.timeZone),
          })}
          closeLabel={text('drawerDialogClose')}
          className="w-(--shifa-size-command)"
        >
          <div className="flex flex-col gap-4">
            {result.state === 'awaiting_approval' ? (
              <Callout
                tone="warning"
                title={
                  above.length > 0
                    ? text('resultAboveTitle', { currencies: above.join('، ') })
                    : text('resultLateTitle')
                }
              >
                {text('resultAboveText')}
              </Callout>
            ) : (
              <Callout tone="success" title={text('resultClosedTitle')}>
                {text('resultClosedText')}
              </Callout>
            )}
            <CurrencyCards list={result.perCurrency} inDialog />
            <DialogActions>
              <Button variant="primary" onClick={close}>
                {text('resultDone')}
              </Button>
            </DialogActions>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        title={text('countTitle')}
        description={text('countSub')}
        closeLabel={text('drawerDialogClose')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          <Callout tone="info" title={text('countHintTitle')}>
            {text('countHintText')}
          </Callout>
          {failure !== null && <DrawerProblem failure={failure} />}
          {/* Three in a row leave no room for the digits on a phone. */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {currencies.map((c) => (
              <NumberInput
                key={c}
                label={text(CURRENCY_NAME[c])}
                unit={text(CURRENCY_SYMBOL[c])}
                steppers={false}
                min={0}
                disabled={byNotes(c)}
                hint={byNotes(c) ? text('countFromNotes') : undefined}
                value={byNotes(c) ? fieldOf(c, notesMinor(c)) : (values[c] ?? null)}
                onValueChange={(v) => {
                  setValues((old) => ({ ...old, [c]: v }));
                }}
              />
            ))}
          </div>
          {shown !== undefined && (
            <section className="flex flex-col gap-2" aria-labelledby="count-notes">
              <h3 id="count-notes" className="m-0 text-data font-semibold">
                {text('countByNotes', { currency: text(CURRENCY_NAME[shown]) })}
              </h3>
              {withNotes.length > 1 && (
                <SegmentedControl
                  aria-label={text('countNotesCurrency')}
                  value={shown}
                  items={withNotes.map((c) => ({ value: c, label: text(CURRENCY_NAME[c]) }))}
                  onValueChange={(value) => {
                    setShown(withNotes.find((c) => c === value));
                  }}
                />
              )}
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                {notesOf(shown).map((n) => (
                  <NumberInput
                    key={`${shown}:${n}`}
                    label={text('countNote', { note: n })}
                    min={0}
                    step={1}
                    value={notes[`${shown}:${n}`] ?? null}
                    onValueChange={(v) => {
                      setNotes((old) => ({ ...old, [`${shown}:${n}`]: v }));
                    }}
                  />
                ))}
              </div>
            </section>
          )}
          <DialogActions>
            <Button variant="ghost" onClick={close}>
              {text('drawerCancel')}
            </Button>
            <Button variant="primary" disabled={busy || !ready} onClick={() => void send()}>
              {text('countGo')}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}
