// The public QR page «دورك» (spec A-05 criteria 16, 46; contract row "Public QR page"; drawing
// A05Qr, approved 2026-12-01): what the patient's phone shows after scanning the ticket. No
// session: GET /public/queue/:token on this origin, without cookies; nothing else is read. States:
// waiting (with «أنت التالي» when nobody is ahead, the delay and a «مؤقت» note), called, done,
// cancelled, expired (410, and an unknown token: the page never tells them apart), not synced
// (an offline ticket, G25), update failed (the last numbers kept with their time, G22), loading.
// It reads again every `refreshSeconds` (20) and on «تحديث», and stops once the turn is over or
// the link is gone. The token is checked here first, so nothing but a token reaches the path.
import type { PublicQueueStatus } from '@shifa/contracts';
import { Button, Callout, EmptyState, Icon, Skeleton } from '@shifa/ui';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  clockOf,
  errorCode,
  publicFetch,
  useWaitingText,
  type WaitingText,
} from '../public-frame.tsx';

/** A server token (22) or the offline format (`p`, the date, 22); as in the contracts. */
const TOKEN = /^(?:p\d{8})?[A-Za-z0-9_-]{22}$/;
const DEFAULT_REFRESH_S = 20;

type View =
  | { kind: 'loading' }
  | { kind: 'firstFailed' }
  | { kind: 'gone'; why: 'expired' | 'notSynced' }
  | { kind: 'status'; status: PublicQueueStatus; at: number; failed: boolean };

/** The room (or the doctor) of a label «د. سامر حداد · العيادة 3»: its last part. */
const placeOf = (label: string) => label.split(' · ').at(-1) ?? label;

function Tile({
  name,
  label,
  value,
  mine = false,
}: {
  name: string;
  label: string;
  value: ReactNode;
  mine?: boolean;
}) {
  return (
    <div
      data-tile={name}
      className={
        mine
          ? 'col-span-2 flex flex-col items-center gap-1 rounded-surface border border-border-default bg-queue-waiting-bg px-2 py-4 text-center'
          : 'flex flex-col items-center gap-1 rounded-surface border border-border-default bg-bg-surface px-2 py-4 text-center'
      }
    >
      <span className={mine ? 'text-data text-text-default' : 'text-data text-text-muted'}>
        {label}
      </span>
      <b
        className={
          mine
            ? 'text-display leading-none font-bold text-queue-waiting-fg tabular-nums'
            : 'text-heading-lg leading-tight font-bold tabular-nums'
        }
      >
        {value}
      </b>
    </div>
  );
}

function Waiting({
  status,
  t,
  zone,
}: {
  status: PublicQueueStatus;
  t: WaitingText;
  zone?: string;
}) {
  const ahead = status.ahead;
  return (
    <>
      <div className="grid grid-cols-2 gap-3" aria-live="polite">
        <Tile name="mine" label={t('qrMine')} value={status.ticketNumber} mine />
        <Tile name="now" label={t('qrNow')} value={status.nowNumber ?? '—'} />
        <Tile
          name="ahead"
          label={t('qrAhead')}
          value={ahead === null ? '—' : ahead === 0 ? t('qrNext') : ahead}
        />
      </div>
      {status.expectedAt !== null && (
        <div
          data-tile="eta"
          className="flex items-center justify-center gap-3 rounded-surface border border-border-default bg-bg-surface px-2 py-4"
        >
          <span className="text-data text-text-muted">{t('qrEta')}</span>
          <b dir="ltr" className="text-heading-sm font-bold tabular-nums">
            ~{clockOf(status.expectedAt, zone)}
          </b>
        </div>
      )}
      {status.delayMinutes !== null && status.delayMinutes > 0 && (
        <Callout tone="warning" icon="clock">
          {t('qrDelay', { count: status.delayMinutes })}
        </Callout>
      )}
      {status.provisionalOrigin && <Callout tone="info">{t('qrTemp')}</Callout>}
    </>
  );
}

function Called({ status, t }: { status: PublicQueueStatus; t: WaitingText }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-1 rounded-surface border border-status-success-solid bg-status-success-solid px-2 py-4 text-center text-status-success-on-solid"
    >
      <span className="text-data">{t('qrCalled')}</span>
      <b className="text-display leading-none font-bold tabular-nums">{status.ticketNumber}</b>
      <span className="text-data">{t('qrGo', { room: placeOf(status.label) })}</span>
    </div>
  );
}

const END = {
  done: { icon: 'check-circle', title: 'qrDoneTitle', text: 'qrDoneText' },
  cancelled: { icon: 'x-circle', title: 'qrCancelledTitle', text: 'qrCancelledText' },
  expired: { icon: 'clock', title: 'qrExpiredTitle', text: 'qrExpiredText' },
  notSynced: { icon: 'wifi-slash', title: 'qrNotSyncedTitle', text: 'qrNotSyncedText' },
} as const;

function Ended({ which, t }: { which: keyof typeof END; t: WaitingText }) {
  const end = END[which];
  return (
    <section className="rounded-surface border border-border-default bg-bg-surface">
      <EmptyState icon={end.icon} title={t(end.title)} description={t(end.text)} headingLevel={2} />
    </section>
  );
}

export function QrPage({
  token,
  timeZone,
}: {
  token: string;
  /** The zone times are shown in; the device's by default (the public read carries none). */
  timeZone?: string;
}) {
  const t = useWaitingText();
  const valid = TOKEN.test(token);
  const [view, setView] = useState<View>(
    valid ? { kind: 'loading' } : { kind: 'gone', why: 'expired' },
  );
  const [now, setNow] = useState(() => Date.now());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alive = useRef(true);

  const read = useCallback(async () => {
    clearTimeout(timer.current);
    let again = true;
    let refresh = DEFAULT_REFRESH_S;
    try {
      const { status, body } = await publicFetch(`/public/queue/${token}`);
      if (!alive.current) return;
      if (status === 200 && body !== null) {
        const data = body as PublicQueueStatus;
        refresh = data.refreshSeconds;
        setView({ kind: 'status', status: data, at: Date.now(), failed: false });
        again = data.state === 'waiting' || data.state === 'called';
      } else if (status === 410 || (status === 404 && errorCode(body) !== 'not_synced')) {
        setView({ kind: 'gone', why: 'expired' });
        again = false;
      } else if (status === 404) {
        setView({ kind: 'gone', why: 'notSynced' });
      } else {
        throw new Error(String(status));
      }
    } catch {
      if (!alive.current) return;
      setView((v) =>
        v.kind === 'status'
          ? { ...v, failed: true }
          : v.kind === 'gone'
            ? v
            : { kind: 'firstFailed' },
      );
    }
    // A read started by «تحديث» while another was in flight: keep one timer, never two loops.
    clearTimeout(timer.current);
    if (again) {
      timer.current = setTimeout(() => {
        void read();
      }, refresh * 1000);
    }
  }, [token]);

  useEffect(() => {
    alive.current = true;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.append(meta);
    if (valid) void read();
    const tick = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
      clearInterval(tick);
      meta.remove();
    };
  }, [read, valid]);

  const status = view.kind === 'status' ? view.status : null;
  const live = status !== null && (status.state === 'waiting' || status.state === 'called');
  const head = status ?? null;

  return (
    <main
      aria-label={t('qrRegion')}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-5 font-ui"
    >
      <title>{t('qrTitle')}</title>
      {head !== null && (
        <div className="flex flex-col gap-1 text-center">
          <strong className="text-heading-sm">{head.clinicName}</strong>
          <span className="text-data text-text-muted">
            {head.branchName} · {head.label}
          </span>
        </div>
      )}

      {view.kind === 'loading' && (
        <section
          aria-label={t('qrLoading')}
          aria-busy="true"
          className="flex flex-col gap-3 rounded-surface border border-border-default bg-bg-surface p-4"
        >
          <span className="sr-only">{t('qrLoading')}</span>
          <Skeleton className="h-16 w-full" />
          <Skeleton shape="line" />
          <Skeleton shape="line" />
        </section>
      )}
      {view.kind === 'firstFailed' && (
        <Callout tone="warning" icon="wifi-slash" title={t('qrFailedTitle')}>
          {t('qrFirstFailed')}
        </Callout>
      )}
      {view.kind === 'gone' && <Ended which={view.why} t={t} />}
      {view.kind === 'status' && view.failed && (
        <Callout tone="warning" icon="wifi-slash" title={t('qrFailedTitle')}>
          {t('qrFailedText', {
            count: view.status.refreshSeconds,
            time: clockOf(view.at, timeZone),
          })}
        </Callout>
      )}
      {status?.state === 'waiting' && (
        <Waiting status={status} t={t} {...(timeZone ? { zone: timeZone } : {})} />
      )}
      {status?.state === 'called' && <Called status={status} t={t} />}
      {status?.state === 'done' && <Ended which="done" t={t} />}
      {status?.state === 'cancelled' && <Ended which="cancelled" t={t} />}

      {live && view.kind === 'status' && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 text-caption text-text-muted"
        >
          <span>
            {view.failed
              ? t('qrUpdatedAt', { time: clockOf(view.at, timeZone) })
              : t('qrUpdatedAgo', { count: Math.max(0, Math.round((now - view.at) / 1000)) })}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void read();
            }}
          >
            {t('qrRefresh')}
          </Button>
        </div>
      )}

      <div className="mt-auto flex flex-col items-center gap-2 text-center text-caption text-text-muted">
        {head?.clinicPhone && view.kind === 'status' && (
          <a
            href={`tel:${head.clinicPhone}`}
            className="inline-flex min-h-(--shifa-size-control-sm) items-center gap-2 rounded-control border border-border-default bg-bg-surface px-3 text-data font-medium text-text-default no-underline"
          >
            <Icon name="phone" />
            {t('qrCall')}
          </a>
        )}
        <span>{t('qrFoot')}</span>
      </div>
    </main>
  );
}
