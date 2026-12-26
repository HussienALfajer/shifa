// «فتح صندوقي» (slice A-06-12; drawing `A06Drawer` state `opening`; criterion 22; improvement 17;
// gap 41): the float per enabled currency, filled from the cashier's last close in the branch, then
// what they counted in the drawer. A session left open on an earlier day refuses the opening
// (`previous_not_closed`), as does one already open.
import type { Currency } from '@shifa/money';
import { Button, Callout, Dialog, DialogActions, DialogContent, NumberInput } from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import type { BillingFailure } from '../errors.ts';
import { amountText } from '../invoice/view.ts';
import { fieldOf, minorOf } from '../pay/amounts.ts';
import { CURRENCY_NAME, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { drawerWrites } from './drawer-data.ts';
import { DrawerProblem } from './drawer-problem.tsx';

export interface LastCount {
  currency: string;
  minor: string;
}

export function OpenDialog({
  branchId,
  branchName,
  day,
  currencies,
  last,
  onOpened,
  onClose,
}: {
  branchId: string;
  branchName: string;
  day: string;
  currencies: readonly Currency[];
  last: readonly LastCount[];
  onOpened: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const { shell } = useShell();
  const lastOf = (c: Currency) => BigInt(last.find((l) => l.currency === c)?.minor ?? '0');
  const [values, setValues] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(currencies.map((c) => [c, fieldOf(c, lastOf(c))])),
  );
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const [busy, setBusy] = useState(false);

  // An empty field is no float; an amount the field cannot take (too many decimals) stops the send.
  const ready = currencies.every(
    (c) =>
      values[c] === null ||
      values[c] === undefined ||
      values[c] === 0 ||
      minorOf(c, values[c]) !== null,
  );

  const send = async () => {
    setBusy(true);
    const float = currencies.map((currency) => ({
      currency,
      minor: String(minorOf(currency, values[currency]) ?? 0n),
    }));
    const outcome = await drawerWrites(shell.api).open(branchId, float);
    setBusy(false);
    if (outcome.ok) onOpened();
    else setFailure(outcome.failure);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('openTitle')}
        description={`${branchName} · ${day}`}
        closeLabel={text('drawerDialogClose')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          <Callout tone="info" title={text('openHintTitle')}>
            {text(last.length > 0 ? 'openHintText' : 'openHintFirst')}
          </Callout>
          {failure !== null && <DrawerProblem failure={failure} />}
          {currencies.map((c) => {
            const left = lastOf(c);
            return (
              <NumberInput
                key={c}
                label={text(CURRENCY_NAME[c])}
                unit={text(CURRENCY_SYMBOL[c])}
                min={0}
                value={values[c] ?? null}
                onValueChange={(v) => {
                  setValues((old) => ({ ...old, [c]: v }));
                }}
                hint={
                  left > 0n
                    ? text('openLeft', {
                        amount: amountText(text, { currency: c, minor: left.toString() }),
                      })
                    : undefined
                }
              />
            );
          })}
          <DialogActions>
            <Button variant="ghost" onClick={onClose}>
              {text('drawerCancel')}
            </Button>
            <Button variant="primary" disabled={busy || !ready} onClick={() => void send()}>
              {text('openGo')}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}
