// The offline banner of «الدور اليوم» (slice A-05-13; drawing `A05Board` `offline`, `syncing`,
// `synced`; spec A-05 criterion 26; I10): «دون اتصال · منذ 12 د · 7 تغييرات بانتظار المزامنة» with
// «التفاصيل» (the offline page); «جارٍ إرسال التغييرات · 3 من 7»; «متصل» once the outbox is empty
// (closable); a session that expired or a device to register again with the changes kept. A-05-16:
// «طباعة قائمة اليوم» offline; an upload the server refused (OD-183); «متصل» and, while rows of
// «بعد المزامنة» remain, «3 للمراجعة» with the way to them.
import { Button, PageBanner } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useReviewRows } from '../queue/after-sync.tsx';
import { useQueueText } from '../queue/text.ts';
import { PrintDayButton } from './day-print.tsx';
import { useOffline } from './use-offline.tsx';

const TICK_MS = 30_000;

function useMinutesSince(since: number | null): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (since === null) return;
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [since]);
  return since === null ? 0 : Math.max(0, Math.floor((Date.now() - since) / 60_000));
}

export function OfflineBanner() {
  const text = useQueueText();
  const navigate = useNavigate();
  const offline = useOffline();
  const minutes = useMinutesSince(offline.offlineSince);
  const kept = useReviewRows();
  if (!offline.enabled) return null;
  const toReview = kept === null ? 0 : kept.rows.length + kept.billing.length;
  const count = offline.outbox.length;
  const details = (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => {
        void navigate({ to: '/queue/offline' });
      }}
    >
      {text('offlineDetails')}
    </Button>
  );
  const review = (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => {
        void navigate({ to: '/queue/offline' });
      }}
    >
      {text('afterReview')}
    </Button>
  );
  const shell = (children: React.ReactNode) => (
    <div data-testid="offline-banner" data-state={offline.status}>
      {children}
    </div>
  );
  if (offline.status === 'expired' && count > 0) {
    return shell(
      <PageBanner tone="warning" title={text('expiredTitle')} action={details}>
        {text('expiredBody', { count })}
      </PageBanner>,
    );
  }
  if (offline.status === 'mismatch' && count > 0) {
    return shell(
      <PageBanner tone="warning" title={text('mismatchTitle')} action={details}>
        {text('mismatchBody', { count })}
      </PageBanner>,
    );
  }
  if (offline.status === 'refused' && count > 0) {
    return shell(
      <PageBanner tone="warning" title={text('refusedTitle')} action={details}>
        {text('refusedBody', { count })}
      </PageBanner>,
    );
  }
  if (!offline.online) {
    return shell(
      <PageBanner
        tone="warning"
        title={text('offlineTitle')}
        action={
          <span className="flex flex-wrap gap-2">
            <PrintDayButton />
            {details}
          </span>
        }
      >
        {text('offlineBanner', { minutes, count })}
      </PageBanner>,
    );
  }
  if (count > 0 || offline.progress) {
    const done = offline.progress?.done ?? 0;
    const total = offline.progress?.total ?? count;
    return shell(
      <PageBanner tone="info" title={text('syncingTitle')} action={details}>
        {text('syncingBody', { done, total })}
      </PageBanner>,
    );
  }
  if (offline.status === 'synced') {
    return shell(
      <PageBanner
        tone="info"
        title={text('syncedTitle')}
        icon="check"
        onDismiss={offline.dismissSynced}
        dismissLabel={text('syncedClose')}
        {...(toReview > 0 ? { action: review } : {})}
      >
        {toReview > 0
          ? `${text('syncedBody')} ${text('afterToReview', { count: toReview })}`
          : text('syncedBody')}
      </PageBanner>,
    );
  }
  if (toReview > 0) {
    return shell(
      <PageBanner tone="info" title={text('afterTitle')} action={review}>
        {text('afterToReview', { count: toReview })}
      </PageBanner>,
    );
  }
  return null;
}
