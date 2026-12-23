// The open drawer's three dialogs (slice A-06-12; drawing `A06Drawer` states `expense`, `safe`,
// `adjust`; criterion 23; OD-196, OD-221): an expense (`expense-dialog.tsx`), a safe deposit (an
// amount per currency, one request each, a note), and a float adjustment (currency, add or take out,
// amount, a required reason). A typed number becomes minor units at the field's edge (`minorOf`,
// OD-216).
import type { Currency } from '@shifa/money';
import { NumberInput, Select, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { minorOf } from '../pay/amounts.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { CurrencySelect, Frame, NOTE_MAX, trimmed, useSend } from './cash-form.tsx';
import { drawerWrites } from './drawer-data.ts';
import { ExpenseDialog } from './expense-dialog.tsx';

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
  const [values, setValues] = useState<Record<string, number | null>>({});
  const [note, setNote] = useState('');
  const { failure, busy, run } = useSend(onSaved);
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
      go={text('safeGo')}
      ready={amounts.length > 0}
      onClose={onClose}
      onSend={() => {
        // One write per currency: each one saved leaves the form at once, so a resend after a
        // refusal never deposits it twice (the route takes no command id).
        void run(
          amounts.map(
            (a) => () => drawerWrites(shell.api).safe(sessionId, { ...a, ...trimmed(note) }),
          ),
          (index) => {
            const sent = amounts[index];
            if (sent === undefined) return;
            setValues((old) => ({ ...old, [sent.currency]: null }));
            if (index < amounts.length - 1) onChanged();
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
          value={values[c] ?? null}
          onValueChange={(v) => {
            setValues((old) => ({ ...old, [c]: v }));
          }}
        />
      ))}
      <Textarea
        label={text('safeNote')}
        dir="auto"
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
  const [currency, setCurrency] = useState<Currency>(currencies[0] ?? 'SYP');
  const [take, setTake] = useState(false);
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const { failure, busy, run } = useSend(onSaved);
  const minor = minorOf(currency, amount);
  return (
    <Frame
      title={text('adjustTitle')}
      description={text('adjustSub')}
      failure={failure}
      busy={busy}
      go={text('adjustGo')}
      ready={minor !== null && note.trim() !== ''}
      onClose={onClose}
      onSend={() => {
        if (minor === null) return;
        void run([
          () =>
            drawerWrites(shell.api).adjust(sessionId, {
              currency,
              amount: (take ? -minor : minor).toString(),
              note: note.trim(),
            }),
        ]);
      }}
    >
      <CurrencySelect currencies={currencies} value={currency} onChange={setCurrency} />
      <Select
        label={text('adjustKind')}
        required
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
        value={amount}
        onValueChange={setAmount}
      />
      <Textarea
        label={text('adjustReason')}
        hint={text('adjustReasonHint')}
        required
        dir="auto"
        maxLength={NOTE_MAX}
        value={note}
        onValueChange={setNote}
      />
    </Frame>
  );
}
