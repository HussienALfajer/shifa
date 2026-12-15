// «صندوقي» on «الحسابات» (slice A-06-10; drawing `A06Rates`; screen contract row «صندوقي»): the
// member's drawer in the branch, its state, since when, today's receipts and the last one's time
// (the newest `sale` movement); no amounts on this page, and «فتح «صندوقي»» (A-06-12). A support
// session has no drawer.
import { Badge, Button, Card } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useMySession } from '../data.ts';
import { useDeviceBilling } from '../device.ts';
import { timeIn } from '../format.ts';
import { SESSION_STATE, useBillingText } from '../text.ts';

function Tile({ children }: { children: ReactNode }) {
  const text = useBillingText();
  return (
    <section aria-labelledby="billing-drawer" className="flex flex-col">
      <Card>
        <div className="flex flex-col gap-3 p-5">
          <h2 id="billing-drawer" className="m-0 text-heading-sm leading-heading font-semibold">
            {text('drawerTitle')}
          </h2>
          {children}
        </div>
      </Card>
    </section>
  );
}

/** «فتح «صندوقي»»: the drawer's own page (A-06-12). */
function DrawerLink() {
  const text = useBillingText();
  const navigate = useNavigate();
  return (
    <div>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          void navigate({ to: '/billing/drawer' });
        }}
      >
        {text('drawerOpen')}
      </Button>
    </div>
  );
}

export function DrawerTile({
  tenantId,
  branchId,
  branchName,
  zone,
  support,
}: {
  tenantId: string;
  branchId: string;
  branchName: string;
  zone: string;
  support: boolean;
}) {
  const text = useBillingText();
  const mine = useMySession(tenantId, branchId, !support);
  const device = useDeviceBilling();
  if (support) {
    return (
      <Tile>
        <p className="m-0 text-data text-text-muted">{text('drawerSupport')}</p>
      </Tile>
    );
  }
  // Offline on the device (A-06-13, `A06Rates` offline): the session the device holds.
  const held = device.active && !device.offline.online ? (device.local?.session ?? null) : null;
  if (held !== null) {
    return (
      <Tile>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="warning">{text('drawerOfflineState')}</Badge>
          <span className="text-data text-text-muted">
            {text('drawerOfflineLine', { time: timeIn(held.openedAt, zone) })}
          </span>
        </div>
        <DrawerLink />
      </Tile>
    );
  }
  const session = mine.data?.session ?? null;
  if (mine.isPending) {
    return (
      <Tile>
        <p aria-busy="true" className="m-0 text-data text-text-muted">
          {text('loadingDrawer')}
        </p>
      </Tile>
    );
  }
  if (session === null) {
    return (
      <Tile>
        <p className="m-0 text-data text-text-muted">{text('drawerNone')}</p>
        <DrawerLink />
      </Tile>
    );
  }
  const last = mine.data?.movements.find((m) => m.kind === 'sale');
  return (
    <Tile>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={session.state === 'open' ? 'success' : 'warning'}>
          {text(SESSION_STATE[session.state])}
        </Badge>
        <span className="text-data text-text-muted">
          {text('drawerOpenSince', { time: timeIn(session.openedAt, zone), branch: branchName })}
        </span>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-text-muted">{text('drawerReceipts')}</dt>
          <dd className="m-0 text-heading-sm font-semibold tabular-nums">{session.receiptCount}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-text-muted">{text('drawerLastReceipt')}</dt>
          <dd className="m-0 text-heading-sm font-semibold tabular-nums">
            {last ? timeIn(last.at, zone) : '—'}
          </dd>
        </div>
      </dl>
      <DrawerLink />
    </Tile>
  );
}
