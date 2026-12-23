// An expense and the photo of its paper (slices A-06-12, A-07-14; drawings `A06Drawer` state `expense`
// and `A07Extras`; A-06 criterion 23, A-07 criterion 57; OD-196, gap 28): the currency, the amount, an
// active category, a note, and a photo that is sent while the rest is written. The photo never blocks
// the expense: saving waits while it is on its way, and goes without it when it did not arrive.
import type { Currency } from '@shifa/money';
import { Callout, NumberInput, Select, Textarea, useToast } from '@shifa/ui';
import { useState } from 'react';
import { PhotoField } from '../../clinical/files/photo-field.tsx';
import { usePhoto } from '../../clinical/files/use-photo.ts';
import { useShell } from '../../providers.tsx';
import type { BillingFailure } from '../errors.ts';
import { amountText } from '../invoice/view.ts';
import { minorOf } from '../pay/amounts.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { CurrencySelect, Frame, NOTE_MAX, trimmed } from './cash-form.tsx';
import { drawerWrites } from './drawer-data.ts';

export function ExpenseDialog({
  sessionId,
  cashierName,
  currencies,
  categories,
  onSaved,
  onClose,
}: {
  sessionId: string;
  cashierName: string;
  currencies: readonly Currency[];
  categories: readonly { id: string; label: string }[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const toast = useToast();
  const { shell } = useShell();
  const [currency, setCurrency] = useState<Currency>(currencies[0] ?? 'SYP');
  const [amount, setAmount] = useState<number | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const [busy, setBusy] = useState(false);
  const photo = usePhoto();
  const minor = minorOf(currency, amount);

  const save = async () => {
    if (minor === null || category === null) return;
    const { fileId } = photo;
    setBusy(true);
    setFailure(null);
    const saved = await drawerWrites(shell.api).expense(sessionId, {
      currency,
      amount: minor.toString(),
      categoryId: category,
      ...trimmed(note),
      ...(fileId === null ? {} : { photoFileId: fileId }),
    });
    setBusy(false);
    if (!saved.ok) {
      setFailure(saved.failure);
      return;
    }
    const kept = saved.data.movement.photo !== null;
    toast.show({
      type: 'success',
      title: text('expenseSaved'),
      description: [
        amountText(text, { currency, minor: minor.toString() }),
        categories.find((c) => c.id === category)?.label,
        ...(kept ? [text('expenseWithPhoto')] : []),
        // Sent, but no longer there to take: the expense stands without it.
        ...(fileId !== null && !kept ? [text('expensePhotoLater')] : []),
      ]
        .filter((part) => part !== undefined)
        .join(' · '),
    });
    onSaved();
  };

  return (
    <Frame
      title={text('expenseTitle')}
      description={text('expenseSub', { name: cashierName })}
      failure={failure}
      busy={busy}
      go={text(
        photo.waiting ? 'expenseWaitsPhoto' : photo.missing ? 'expenseGoWithoutPhoto' : 'expenseGo',
      )}
      ready={minor !== null && category !== null && !photo.waiting}
      onClose={onClose}
      onSend={() => {
        void save();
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
      <PhotoField label={text('expensePhoto')} photo={photo} disabled={busy} />
      {photo.missing && (
        <Callout tone="info" title={text('expenseNoPhotoTitle')} data-testid="expense-no-photo">
          {text('expenseNoPhotoText')}
        </Callout>
      )}
    </Frame>
  );
}
