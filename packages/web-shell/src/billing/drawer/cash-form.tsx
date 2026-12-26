// What the open drawer's dialogs share (slice A-06-12; drawing `A06Drawer`): the frame with its
// problem and actions, the currency.
import type { Currency } from '@shifa/money';
import { Button, Dialog, DialogActions, DialogContent, Select } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { BillingFailure } from '../errors.ts';
import { CURRENCY_NAME, useBillingText } from '../text.ts';
import { DrawerProblem } from './drawer-problem.tsx';

export const NOTE_MAX = 200;

export const trimmed = (note: string) => (note.trim() === '' ? {} : { note: note.trim() });

export function Frame({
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

export function CurrencySelect({
  currencies,
  value,
  onChange,
  disabled = false,
}: {
  currencies: readonly Currency[];
  value: Currency;
  onChange: (c: Currency) => void;
  disabled?: boolean;
}) {
  const text = useBillingText();
  return (
    <Select
      label={text('expenseCurrency')}
      required
      disabled={disabled}
      items={currencies.map((c) => ({ value: c, label: text(CURRENCY_NAME[c]) }))}
      value={value}
      onValueChange={(v) => {
        if (v !== null) onChange(v as Currency);
      }}
    />
  );
}
