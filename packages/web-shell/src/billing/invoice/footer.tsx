// The invoice drawer's actions (slice A-06-11a; drawing `A06Invoice`; criteria 15–17, 19): a draft
// has «حفظ مسودة» (every change is already saved, so it closes), «إصدار دون دفع», «إصدار ودفع» and
// «عربون على المسودة» in its menu; an issued invoice has «دفع» or «دفع الباقي»; anything else, or a
// member without `billing.charge`, has «إغلاق». Paying needs the member's own open drawer: without
// one the buttons wait with «افتح صندوقك أولًا» (criterion 19).
import { Button, DrawerActions, Menu, MenuContent, MenuItem, MenuTrigger } from '@shifa/ui';
import type { Invoice } from '../invoice-data.ts';
import { useBillingText } from '../text.ts';

export type PayMode = 'pay' | 'deposit';

export function InvoiceFooter({
  inv,
  charge,
  canPay,
  blocked,
  busy,
  onClose,
  onIssue,
  onPay,
}: {
  inv: Invoice;
  /** `billing.charge`, not a support session. */
  charge: boolean;
  /** The member's own drawer is open. */
  canPay: boolean;
  /** Issuing waits (a discount above the limit). */
  blocked: boolean;
  busy: boolean;
  onClose: () => void;
  onIssue: (pay: boolean) => void;
  onPay: (mode: PayMode) => void;
}) {
  const text = useBillingText();
  const hint = charge && !canPay && inv.state !== 'paid' && inv.state !== 'voided';
  return (
    <DrawerActions>
      {hint && (
        <span data-slot="no-session" className="me-auto self-center text-caption text-text-muted">
          {text('invOpenDrawerFirst')}
        </span>
      )}
      {charge && inv.state === 'draft' ? (
        <>
          <Menu
            onAction={(value) => {
              if (value === 'deposit') onPay('deposit');
            }}
          >
            <MenuTrigger variant="ghost" icon="dots" aria-label={text('invMoreActions')} />
            <MenuContent title={text('invMoreActions')} closeLabel={text('invClose')}>
              <MenuItem
                value="deposit"
                disabled={!canPay || busy}
                hint={canPay ? undefined : text('invOpenDrawerFirst')}
              >
                {text('invDepositOnDraft')}
              </MenuItem>
            </MenuContent>
          </Menu>
          <Button variant="secondary" onClick={onClose}>
            {text('invSaveDraft')}
          </Button>
          <Button
            variant="secondary"
            disabled={blocked || busy || inv.lines.length === 0}
            onClick={() => {
              onIssue(false);
            }}
          >
            {text('invIssueOnly')}
          </Button>
          <Button
            variant="primary"
            disabled={blocked || busy || !canPay || inv.lines.length === 0}
            onClick={() => {
              onIssue(true);
            }}
          >
            {text('invIssueAndPay')}
          </Button>
        </>
      ) : charge && (inv.state === 'issued' || inv.state === 'partly_paid') ? (
        <>
          <Button variant="secondary" onClick={onClose}>
            {text('invClose')}
          </Button>
          <Button
            variant="primary"
            disabled={!canPay || busy}
            onClick={() => {
              onPay('pay');
            }}
          >
            {text(inv.state === 'partly_paid' ? 'invPayRest' : 'invPay')}
          </Button>
        </>
      ) : (
        <Button variant="secondary" onClick={onClose}>
          {text('invClose')}
        </Button>
      )}
    </DrawerActions>
  );
}
