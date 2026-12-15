// The open drawer's three dialogs (slice A-06-12; drawing `A06Drawer` states `expense`, `safe`,
// `adjust`; criterion 23; OD-196, OD-221): an expense (currency, amount, an active category, a
// note; no photo until file storage exists), a safe deposit (an amount per currency, one request
// each, a note), and a float adjustment (currency, add or take out, amount, a required reason).
// A typed number becomes minor units at the field's edge (`minorOf`, OD-216).
import type { Currency } from '@shifa/money';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  NumberInput,
  Select,
  Textarea,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useShell } from '../../providers.tsx';
import type { BillingFailure, BillingOutcome } from '../errors.ts';
import { minorOf } from '../pay/amounts.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { drawerWrites } from './drawer-data.ts';
import { DrawerProblem } from './drawer-problem.tsx';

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

const NOTE_MAX = 200;

function Frame({
  title,
  description,
  failure,
  busy,
  go,
  ready,
  onSend,
  onClose,
  children,
}: {
  title: string;
  description: string;
  failure: BillingFailure | null;
  busy: boolean;
  go: string;
  ready: boolean;
  onSend: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const text = useBillingText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={title}
        description={description}
        closeLabel={text('drawerDialogClose')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          {failure !== null && <DrawerProblem failure={failure} />}
          {children}
          <DialogActions>
            <Button variant="ghost" onClick={onClose}>
              {text('drawerCancel')}
            </Button>
            <Button variant="primary" disabled={busy || !ready} onClick={onSend}>
              {go}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function useSend(onSaved: () => void) {
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const [busy, setBusy] = useState(false);
  /** Sends the writes in order and stops at the first refusal; `saved` follows each success. */
  const run = async (
    writes: (() => Promise<BillingOutcome<unknown>>)[],
    saved?: (index: number) => void,
  ) => {
    setBusy(true);
    setFailure(null);
    for (const [index, write] of writes.entries()) {
      const outcome = await write();
      if (!outcome.ok) {
        setBusy(false);
        setFailure(outcome.failure);
        return;
      }
      saved?.(index);
    }
    setBusy(false);
    onSaved();
  };
  return { failure, busy, run };
}

function CurrencySelect({
  currencies,
  value,
  onChange,
}: {
  currencies: readonly Currency[];
  value: Currency;
  onChange: (c: Currency) => void;
}) {
  const text = useBillingText();
  return (
    <Select
      label={text('expenseCurrency')}
      required
      items={currencies.map((c) => ({ value: c, label: text(CURRENCY_NAME[c]) }))}
      value={value}
      onValueChange={(v) => {
        if (v !== null) onChange(v as Currency);
      }}
    />
  );
}

const trimmed = (note: string) => (note.trim() === '' ? {} : { note: note.trim() });

export function CashDialogs(props: Props) {
  if (props.kind === 'expense') return <ExpenseDialog {...props} />;
  if (props.kind === 'safe') return <SafeDialog {...props} />;
  return <AdjustDialog {...props} />;
}

function ExpenseDialog({
  sessionId,
  cashierName,
  currencies,
  categories,
  onSaved,
  onClose,
}: Props) {
  const text = useBillingText();
  const { shell } = useShell();
  const [currency, setCurrency] = useState<Currency>(currencies[0] ?? 'SYP');
  const [amount, setAmount] = useState<number | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const { failure, busy, run } = useSend(onSaved);
  const minor = minorOf(currency, amount);
  return (
    <Frame
      title={text('expenseTitle')}
      description={text('expenseSub', { name: cashierName })}
      failure={failure}
      busy={busy}
      go={text('expenseGo')}
      ready={minor !== null && category !== null}
      onClose={onClose}
      onSend={() => {
        if (minor === null || category === null) return;
        void run([
          () =>
            drawerWrites(shell.api).expense(sessionId, {
              currency,
              amount: minor.toString(),
              categoryId: category,
              ...trimmed(note),
            }),
        ]);
      }}
    >
      <CurrencySelect currencies={currencies} value={currency} onChange={setCurrency} />
      <NumberInput
        label={text('expenseAmount')}
        unit={text(CURRENCY_SYMBOL[currency])}
        min={0}
        value={amount}
        onValueChange={setAmount}
      />
      <Select
        label={text('expenseCategory')}
        required
        items={categories.map((c) => ({ value: c.id, label: c.label }))}
        value={category}
        hint={categories.length === 0 ? text('expenseNoCategories') : undefined}
        onValueChange={setCategory}
      />
      <Textarea
        label={text('expenseNote')}
        hint={text('expenseNoteHint')}
        dir="auto"
        maxLength={NOTE_MAX}
        value={note}
        onValueChange={setNote}
      />
    </Frame>
  );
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
