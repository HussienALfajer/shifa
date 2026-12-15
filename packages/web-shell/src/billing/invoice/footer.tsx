// The invoice drawer's actions (slice A-06-11a; drawing `A06Invoice`; criteria 15–17, 19): a draft
// has «حفظ مسودة» (every change is already saved, so it closes), «إصدار دون دفع», «إصدار ودفع» and
// «عربون على المسودة» in its menu; an issued invoice has «دفع» or «دفع الباقي»; anything else, or a
// member without `billing.charge`, has «إغلاق». Paying needs the member's own open drawer: without
// one the buttons wait with «افتح صندوقك أولًا» (criterion 19).
import { Button, DrawerActions, Menu, MenuContent, MenuItem, MenuTrigger } from '@shifa/ui';
import type { Invoice } from '../invoice-data.ts';
import { useBillingText } from '../text.ts';

export type PayMode = 'pay' | 'deposit';
/** The dialogs «المزيد» opens on an issued invoice (A-06-11b), and its A5 print (A-06-12). */
export type MoreAction = 'plan' | 'refund' | 'void' | 'print';

export function InvoiceFooter({
  inv,
  charge,
  canPay,
  blocked,
  busy,
  onClose,
  onIssue,
  onPay,
  more = [],
  onMore,
  offline = false,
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
  /** «المزيد» on an issued invoice: what this member may open (A-06-11b). */
  more?: readonly MoreAction[];
  onMore?: (action: MoreAction) => void;
  /** Offline on the device (A-06-13): what needs the network is shown disabled. */
  offline?: boolean;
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
          <MoreMenu more={more} onMore={onMore} offline={offline} />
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
        <>
          <MoreMenu more={more} onMore={onMore} offline={offline} />
          <Button variant="secondary" onClick={onClose}>
            {text('invClose')}
          </Button>
        </>
      )}
    </DrawerActions>
  );
}

const MORE_WORD = {
  plan: 'planMenu',
  refund: 'refundMenu',
  void: 'voidMenu',
  print: 'printInvoiceA5',
} as const;

function MoreMenu({
  more,
  onMore,
  offline,
}: {
  more: readonly MoreAction[];
  onMore: ((action: MoreAction) => void) | undefined;
  offline: boolean;
}) {
  const text = useBillingText();
  if (more.length === 0 || onMore === undefined) return null;
  return (
    <Menu
      onAction={(value) => {
        if (value === 'plan' || value === 'refund' || value === 'void' || value === 'print') {
          onMore(value);
        }
      }}
    >
      <MenuTrigger variant="ghost" icon="dots" aria-label={text('invMoreActions')} />
      <MenuContent title={text('invMoreActions')} closeLabel={text('invClose')}>
        {more.map((a) => (
          <MenuItem key={a} value={a} disabled={offline && a !== 'refund'}>
            {text(offline && a === 'void' ? 'invVoidOffline' : MORE_WORD[a])}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
