// The TV's pairing screen (spec A-05 criteria 19, 45; contract rows Pairing, Waiting for the
// owner; drawing A05Tv states `pairing`, `revoked`; G19, G20, I19): a 6-digit code from POST
// /screen-devices/pairing-codes with a QR opening «إضافة شاشة» with the code filled, the time
// left, and a poll every 3 s with the poll token in the body (never in a path or a log). Paired:
// the device token goes to the caller once. An expired or unknown code, or the time running out,
// brings a new code; OK (Enter) on the remote asks for one at once; 429 says «حاول بعد قليل» and
// tries again after 30 s. After a revoke it says so above the new code.
import type { ScreenPairingCode, ScreenPairingState } from '@shifa/contracts';
import { PairingCode } from '@shifa/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { publicFetch, useWaitingText } from '../public-frame.tsx';
import { TV_RULES } from './tv-model.ts';

/** A code is valid 10 minutes; a TV whose clock disagrees with the server's falls back to that. */
const CODE_MS = 10 * 60_000;

interface Code {
  code: string;
  pollToken: string;
  /** This device's clock when the code ends. */
  endsAt: number;
}

export function TvPairing({
  revoked,
  origin,
  onPaired,
}: {
  revoked: boolean;
  origin: string;
  onPaired: (deviceToken: string) => void;
}) {
  const t = useWaitingText();
  const [code, setCode] = useState<Code | null>(null);
  const [limited, setLimited] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const paired = useRef(onPaired);
  paired.current = onPaired;
  const request = useRef<() => void>(() => undefined);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: Code | null = null;

    const later = (fn: () => void, ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(fn, ms);
    };

    const newCode = async () => {
      clearTimeout(timer);
      try {
        const { status, body } = await publicFetch('/screen-devices/pairing-codes', {
          method: 'POST',
        });
        if (stopped) return;
        if (status !== 201) {
          setLimited(status === 429);
          later(() => void newCode(), TV_RULES.pairRetryMs);
          return;
        }
        const data = body as ScreenPairingCode;
        let left = Date.parse(data.expiresAt) - Date.now();
        if (!(left > 0) || left > CODE_MS) left = CODE_MS;
        current = { code: data.code, pollToken: data.pollToken, endsAt: Date.now() + left };
        setLimited(false);
        setCode(current);
        later(() => void poll(), TV_RULES.pairPollMs);
      } catch {
        if (!stopped) later(() => void newCode(), TV_RULES.pairRetryMs);
      }
    };

    const poll = async () => {
      if (!current) return;
      if (Date.now() >= current.endsAt) {
        void newCode();
        return;
      }
      try {
        const { status, body } = await publicFetch('/screen-devices/pairing-codes/poll', {
          method: 'POST',
          body: { pollToken: current.pollToken },
        });
        if (stopped) return;
        const data = body as ScreenPairingState | null;
        if (status === 200 && data?.status === 'paired' && data.deviceToken) {
          stopped = true;
          paired.current(data.deviceToken);
          return;
        }
        if (status === 404 || data?.status === 'expired') {
          void newCode();
          return;
        }
      } catch {
        // The network is down: poll again; the code stays on screen.
      }
      if (!stopped) later(() => void poll(), TV_RULES.pairPollMs);
    };

    request.current = () => void newCode();
    void newCode();
    const tick = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, []);

  const onKey = useCallback((event: KeyboardEvent) => {
    if (event.key === 'Enter') request.current();
  }, []);
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onKey]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center tv-gap-6 tv-p-12 text-center">
      <h1 className="m-0 tv-text-18 font-bold">
        {revoked ? t('tvRevokedTitle') : t('tvPairTitle')}
      </h1>
      <p className="m-0 tv-max-w-320 tv-text-11 text-text-muted">
        {revoked ? t('tvRevokedText') : t('tvPairText')}
      </p>
      {limited && (
        <p role="status" className="m-0 tv-text-11 text-status-warning-fg">
          {t('tvRateLimited')}
        </p>
      )}
      {code !== null && !limited && (
        <PairingCode
          code={code.code}
          url={`${origin}/settings/screens/add?code=${code.code}`}
          secondsLeft={Math.max(0, Math.round((code.endsAt - now) / 1000))}
          hint={t('tvPairHint')}
        />
      )}
    </div>
  );
}
