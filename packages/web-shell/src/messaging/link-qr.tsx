// The QR that links a WhatsApp number (slice A-09-05; spec A-09 criteria 14, 33, 34), one way for a
// clinic's number and the platform's. Its value is read as often as the server says, lives in this
// component's state alone while someone may scan it, and is dropped when it is scanned, expired or
// left: never in the query cache, storage, a URL or a log.
import type { Schemas } from '@shifa/api-client-ts';
import { Button, cn, QrCode } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import type { ShellClient } from '../client.ts';
import { errorFacts } from '../client.ts';
import { useShell } from '../providers.tsx';
import { Awaiting, QR_BIG, QrPane } from './parts.tsx';
import { useMessagingText } from './text.ts';

type WhatsAppQr = Schemas['WhatsAppQr'];
export type QrOf = 'clinic' | 'platform';

const read = (shell: ShellClient, of: QrOf) =>
  of === 'clinic'
    ? shell.api.GET('/messaging/whatsapp/qr')
    : shell.api.GET('/platform/messaging/qr');

type View =
  | { kind: 'preparing' }
  | { kind: 'ready'; value: string }
  /** Nobody scanned it in time: only a person starts again. */
  | { kind: 'expired' }
  /** No answer: asked again by itself, no old code left on the screen. */
  | { kind: 'away' };

/** Whatever the two clocks say, a QR is asked for again within these. */
const SOON_MS = 1000;
const LATE_MS = 10_000;
const AGAIN_MS = 5000;

const waitUntil = (renewsAt: string): number =>
  Math.min(LATE_MS, Math.max(SOON_MS, Date.parse(renewsAt) - Date.now()));

/**
 * Reads the QR while `active`; `onMoved` when it was scanned or there is no link any more. An answer
 * is used only once `stillOurs` says that it is this clinic's.
 */
export function useLinkQr(
  of: QrOf,
  active: boolean,
  onMoved: () => void,
  stillOurs?: () => Promise<boolean>,
): View {
  const { shell } = useShell();
  const [view, setView] = useState<View>({ kind: 'preparing' });
  const calls = useRef({ onMoved, stillOurs });
  useEffect(() => {
    calls.current = { onMoved, stillOurs };
  });
  useEffect(() => {
    if (!active) return undefined;
    let left = false;
    const gone = () => left;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (next: View, again?: number) => {
      if (left) return;
      setView(next);
      if (again !== undefined) timer = setTimeout(() => void ask(), again);
    };
    const answered = (qr: WhatsAppQr) => {
      if (qr.renewsAt === null) {
        calls.current.onMoved();
        show({ kind: 'preparing' }, AGAIN_MS);
        return;
      }
      const wait = waitUntil(qr.renewsAt);
      show(qr.value === null ? { kind: 'preparing' } : { kind: 'ready', value: qr.value }, wait);
    };
    async function ask() {
      try {
        const { data, error } = await read(shell, of);
        const ours = data === undefined || ((await calls.current.stillOurs?.()) ?? true);
        // The page may have been left while either was asked.
        if (gone()) return;
        if (!ours) {
          show({ kind: 'preparing' }, AGAIN_MS);
          return;
        }
        if (data) {
          answered(data);
          return;
        }
        const { code } = errorFacts(error);
        if (code === 'scan_expired') show({ kind: 'expired' });
        else if (code === 'not_linked') {
          calls.current.onMoved();
          show({ kind: 'preparing' });
        } else show({ kind: 'away' }, AGAIN_MS);
      } catch {
        show({ kind: 'away' }, AGAIN_MS);
      }
    }
    void ask();
    return () => {
      left = true;
      clearTimeout(timer);
      setView({ kind: 'preparing' });
    };
  }, [shell, of, active]);
  return view;
}

/** What stands behind «أظهر رمزًا جديدًا»: the shape of a code, never the one that expired. */
const FADED = 'SHIFA';

/** The code with the line under it; faded once it expired or was scanned. */
export function LinkQr({
  of,
  linking,
  expiredText,
  busy,
  disabled = false,
  stillOurs,
  onMoved,
  onAgain,
}: {
  of: QrOf;
  /** Scanned: the phone is finishing. */
  linking: boolean;
  expiredText: string;
  busy: boolean;
  disabled?: boolean;
  /** A clinic's: whether the answer is still that clinic's. */
  stillOurs?: () => Promise<boolean>;
  onMoved: () => void;
  onAgain: () => void;
}) {
  const text = useMessagingText();
  const view = useLinkQr(of, !linking, onMoved, stillOurs);
  const over = linking || view.kind === 'expired';
  return (
    <QrPane>
      <div className="relative grid place-items-center">
        {over ? (
          <span aria-hidden="true" data-testid="qr-faded" className="opacity-25">
            <QrCode value={FADED} label={text('scanQrLabel')} className={QR_BIG} />
          </span>
        ) : (
          <QrCode
            value={view.kind === 'ready' ? view.value : undefined}
            label={text(view.kind === 'ready' ? 'scanQrLabel' : 'scanPreparing')}
            className={cn(QR_BIG)}
          />
        )}
        {!linking && view.kind === 'expired' && (
          <span className="absolute">
            <Button
              variant="primary"
              startIcon="eye"
              loading={busy}
              disabled={disabled}
              onClick={onAgain}
            >
              {text('scanNew')}
            </Button>
          </span>
        )}
      </div>
      {linking ? (
        <Awaiting>{text('scanLinking')}</Awaiting>
      ) : view.kind === 'expired' ? (
        <Awaiting still>{expiredText}</Awaiting>
      ) : view.kind === 'away' ? (
        <Awaiting>{text('scanGatewayDown')}</Awaiting>
      ) : view.kind === 'preparing' ? (
        <Awaiting>{text('scanPreparing')}</Awaiting>
      ) : (
        <Awaiting>{text('scanWaiting')}</Awaiting>
      )}
    </QrPane>
  );
}
