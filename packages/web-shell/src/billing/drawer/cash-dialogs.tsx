// The open drawer's three dialogs (slice A-06-12; drawing `A06Drawer` states `expense`, `safe`,
// `adjust`; criterion 23; OD-196, OD-221): an expense (`expense-dialog.tsx`), a safe deposit (an
// amount per currency, one request each, a note), and a float adjustment (currency, add or take out,
// amount, a required reason). A typed number becomes minor units at the field's edge (`minorOf`,
// OD-216).
import type { Currency } from '@shifa/money';
import { NumberInput, Select, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import type { Command } from '../invoice-data.ts';
import { fieldOf, minorOf } from '../pay/amounts.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { CurrencySelect, Frame, NOTE_MAX, trimmed } from './cash-form.tsx';
import { type AdjustBody, drawerWrites, type SafeBody } from './drawer-data.ts';
import { ExpenseDialog } from './expense-dialog.tsx';
import { useMovements } from './use-movement.ts';

export type CashDialog = 'expense' | 'safe' | 'adjust';

interface Props {
  kind: CashDialog;
  sessionId: string;
  cashierName: string;
  currencies: readonly Currency[];
  categories: readonly { id: string; label: string }[];
  onSaved: () => void;
  /** A part of the dialog was saved (a safe deposit's first currencies): the page reads again. */
  onChanged: () => void;
  onClose: () => void;
}

export function CashDialogs(props: Props) {
  if (props.kind === 'expense') return <ExpenseDialog {...props} />;
  if (props.kind === 'safe') return <SafeDialog {...props} />;
  return <AdjustDialog {...props} />;
}

function SafeDialog({ sessionId, currencies, onSaved, onChanged, onClose }: Props) {
  const text = useBillingText();
  const { shell } = useShell();
  // One request per currency: each one saved leaves the form at once.
  const { kept, failure, busy, lost, locked, send } = useMovements(
    `safe:${sessionId}`,
    (body: Command & SafeBody) => drawerWrites(shell.api).safe(sessionId, body),
  );
  const [values, setValues] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(kept.map((k) => [k.currency, fieldOf(k.currency, BigInt(k.amount))])),
  );
  const [note, setNote] = useState(kept[0]?.note ?? '');
  const amounts = currencies.flatMap((c) => {
    const minor = minorOf(c, values[c]);
    return minor === null ? [] : [{ currency: c, amount: minor.toString() }];
  });
  return (
    <Frame
      title={text('safeTitle')}
      description={text('safeSub')}
      failure={failure}
      busy={busy}
      go={text(lost ? 'payRetry' : 'safeGo')}
      ready={amounts.length > 0}
      onClose={onClose}
      onSend={() => {
        void send(
          amounts.map((a) => ({ ...a, ...trimmed(note) })),
          (sent, _answer, left) => {
            setValues((old) => ({ ...old, [sent.currency]: null }));
            if (left > 0) onChanged();
            else onSaved();
          },
        );
      }}
    >
      {currencies.map((c) => (
        <NumberInput
          key={c}
          label={text(CURRENCY_NAME[c])}
          unit={text(CURRENCY_SYMBOL[c])}
          min={0}
          disabled={locked}
          value={values[c] ?? null}
          onValueChange={(v) => {
            setValues((old) => ({ ...old, [c]: v }));
          }}
        />
      ))}
      <Textarea
        label={text('safeNote')}
        dir="auto"
        disabled={locked}
        maxLength={NOTE_MAX}
        value={note}
        onValueChange={setNote}
      />
    </Frame>
  );
}

function AdjustDialog({ sessionId, currencies, onSaved, onClose }: Props) {
  const text = useBillingText();
  const { shell } = useShell();
  const { kept, failure, busy, lost, locked, send } = useMovements(
    `adjust:${sessionId}`,
    (body: Command & AdjustBody) => drawerWrites(shell.api).adjust(sessionId, body),
  );
  const [sent] = kept;
  const by = sent === undefined ? null : BigInt(sent.amount);
  const [currency, setCurrency] = useState<Currency>(sent?.currency ?? currencies[0] ?? 'SYP');
  const [take, setTake] = useState(by !== null && by < 0n);
  const [amount, setAmount] = useState<number | null>(
    by === null ? null : fieldOf(currency, by < 0n ? -by : by),
  );
  const [note, setNote] = useState(sent?.note ?? '');
  const minor = minorOf(currency, amount);
  return (
    <Frame
      title={text('adjustTitle')}
      description={text('adjustSub')}
      failure={failure}
      busy={busy}
      go={text(lost ? 'payRetry' : 'adjustGo')}
      ready={minor !== null && note.trim() !== ''}
      onClose={onClose}
      onSend={() => {
        if (minor === null) return;
        const signed = (take ? -minor : minor).toString();
        void send([{ currency, amount: signed, note: note.trim() }], onSaved);
      }}
    >
      <CurrencySelect
        currencies={currencies}
        value={currency}
        onChange={setCurrency}
        disabled={locked}
      />
      <Select
        label={text('adjustKind')}
        required
        disabled={locked}
        items={[
          { value: 'add', label: text('adjustAdd') },
          { value: 'take', label: text('adjustTake') },
        ]}
        value={take ? 'take' : 'add'}
        onValueChange={(v) => {
          setTake(v === 'take');
        }}
      />
      <NumberInput
        label={text('expenseAmount')}
        unit={text(CURRENCY_SYMBOL[currency])}
        min={0}
        disabled={locked}
        value={amount}
        onValueChange={setAmount}
      />
      <Textarea
        label={text('adjustReason')}
        hint={text('adjustReasonHint')}
        required
        disabled={locked}
        dir="auto"
        maxLength={NOTE_MAX}
        value={note}
        onValueChange={setNote}
      />
    </Frame>
  );
}
