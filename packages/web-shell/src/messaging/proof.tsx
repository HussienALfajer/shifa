// Proving that a phone is one's own by a WhatsApp message (slice A-09-05; drawings `A09Forgot` and
// `A09Account`; spec A-09 criteria 24–29, 57): a code for this device alone, sent from the phone to the
// platform's number. On a computer the QR comes first, on a phone the button (improvement 10). The
// code lives in this component's state while it is shown: never in the query cache, storage, a log or
// a URL, but for the `wa.me` link the browser builds itself.
import type { Schemas } from '@shifa/api-client-ts';
import { PROOF_RULES } from '@shifa/contracts';
import { Button, Callout, QrCode } from '@shifa/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { hasWhatsAppApp, openOutside, whatsappUrl } from '../appointments/links.ts';
import { clockTime } from '../auth/dates.ts';
import { useIsPhone } from '../auth/media.ts';
import { errorFacts } from '../client.ts';
import { nationalPhone } from '../patients/format.ts';
import { Awaiting } from './parts.tsx';
import { isolated, useMessagingText } from './text.ts';

type PhoneProof = Schemas['PhoneProof'];
export type ProofState = PhoneProof['state'];

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
}

const ASK_MS = 3000;
/** A message takes seconds: after this long the person is told what to check. */
const LATE_MS = 60_000;

export type ProofView =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | {
      kind: 'open';
      proof: PhoneProof;
      state: ProofState;
      late: boolean;
      /** The last question got no answer; it is asked again. */
      offline: boolean;
    }
  | { kind: 'refused'; code: string; until: number | null };

/**
 * Starts a proof and asks how it stands until it is proven or expired. A hidden number or another
 * sender does not end it: the right phone may still send the code (criterion 27).
 */
export function useProof<R extends { state: ProofState }>({
  start,
  read,
  onVerified,
}: {
  start: () => Promise<Answer<PhoneProof>>;
  read: (id: string) => Promise<Answer<R>>;
  onVerified: (id: string, answer: R) => void;
}) {
  const [view, setView] = useState<ProofView>({ kind: 'idle' });
  const inFlight = useRef(false);
  const turn = useRef(0);
  const calls = useRef({ read, onVerified });
  useEffect(() => {
    calls.current = { read, onVerified };
  });

  async function begin() {
    if (inFlight.current) return;
    inFlight.current = true;
    turn.current += 1;
    const mine = turn.current;
    // Asked for a number that was changed meanwhile: its code is never shown beside another.
    const over = () => turn.current !== mine;
    setView({ kind: 'starting' });
    try {
      const { data, error } = await start();
      if (over()) return;
      if (data) {
        setView({ kind: 'open', proof: data, state: data.state, late: false, offline: false });
      } else {
        const { code, until } = errorFacts(error);
        setView({ kind: 'refused', code, until: until ?? null });
      }
    } catch {
      if (!over()) setView({ kind: 'refused', code: 'network', until: null });
    } finally {
      if (!over()) inFlight.current = false;
    }
  }

  const id = view.kind === 'open' ? view.proof.id : null;
  const ended = view.kind === 'open' && view.state === 'expired';
  useEffect(() => {
    if (id === null || ended) return undefined;
    let left = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const change = (part: Partial<Extract<ProofView, { kind: 'open' }>>) => {
      setView((v) => (v.kind === 'open' && v.proof.id === id ? { ...v, ...part } : v));
    };
    const again = () => {
      timer = setTimeout(() => void ask(id), ASK_MS);
    };
    async function ask(proofId: string) {
      try {
        const { data, error } = await calls.current.read(proofId);
        if (left) return;
        if (data === undefined) {
          // Gone, or never this device's: a new code is the way on.
          if (errorFacts(error).code === 'not_found') change({ state: 'expired' });
          else {
            change({ offline: true });
            again();
          }
          return;
        }
        if (data.state === 'verified') {
          calls.current.onVerified(proofId, data);
          return;
        }
        change({ state: data.state, offline: false });
        again();
      } catch {
        if (left) return;
        change({ offline: true });
        again();
      }
    }
    again();
    const late = setTimeout(() => {
      change({ late: true });
    }, LATE_MS);
    return () => {
      left = true;
      clearTimeout(timer);
      clearTimeout(late);
    };
  }, [id, ended]);

  return {
    view,
    begin,
    /** Forgets the code: another number is typed, or the page moves on. */
    reset: () => {
      turn.current += 1;
      inFlight.current = false;
      setView({ kind: 'idle' });
    },
    /** The proof ran out after it was proven: another code is needed. */
    expire: () => {
      setView((v) => (v.kind === 'open' ? { ...v, state: 'expired' } : v));
    },
  };
}

/** What each way out says, by where the proof was asked for. */
export interface ProofWords {
  hidden: string;
  other: string;
  /** Too many tries, with the hour it opens again when the server named it. */
  many: (time: string | null) => string;
  down: string;
}

export function ProofPanel({
  view,
  phone,
  words,
  onAgain,
}: {
  view: Exclude<ProofView, { kind: 'idle' }>;
  /** The number being proven, as it is read. */
  phone: string;
  words: ProofWords;
  onAgain: () => void;
}) {
  const text = useMessagingText();
  const newCode = (
    <div>
      <Button variant="primary" startIcon="phone" onClick={onAgain}>
        {text('proofNew')}
      </Button>
    </div>
  );
  if (view.kind === 'starting') return <Awaiting>{text('loading')}</Awaiting>;
  if (view.kind === 'refused') return <Refused view={view} words={words} onAgain={onAgain} />;
  switch (view.state) {
    case 'hidden_number':
      return (
        <Callout tone="warning" icon="eye-slash" title={text('proofHiddenTitle')}>
          {text('proofHiddenText')} {words.hidden}
        </Callout>
      );
    case 'wrong_sender':
      return (
        <>
          <Callout tone="warning" title={text('proofOtherTitle')}>
            {words.other}
          </Callout>
          {newCode}
        </>
      );
    case 'expired':
      return (
        <>
          <Callout tone="warning" icon="clock" title={text('proofExpiredTitle')}>
            {text('proofExpiredText', { minutes: PROOF_RULES.minutes })}
          </Callout>
          {newCode}
        </>
      );
    case 'waiting':
    case 'verified':
      return (
        <>
          <Code proof={view.proof} />
          {view.offline ? (
            <Callout tone="warning" icon="wifi-slash" title={text('proofOfflineTitle')}>
              {text('proofOfflineText')}
            </Callout>
          ) : (
            <Awaiting>{text('proofWaiting')}</Awaiting>
          )}
          {view.late && !view.offline && (
            <Callout tone="info" icon="clock" title={text('proofLateTitle')}>
              {text('proofLateText', { phone: isolated(phone) })}
            </Callout>
          )}
        </>
      );
  }
}

function Refused({
  view,
  words,
  onAgain,
}: {
  view: Extract<ProofView, { kind: 'refused' }>;
  words: ProofWords;
  onAgain: () => void;
}) {
  const text = useMessagingText();
  const again: ReactNode = (
    <Button size="sm" variant="secondary" onClick={onAgain}>
      {text('retry')}
    </Button>
  );
  if (view.code === 'rate_limited') {
    return (
      <Callout tone="warning" icon="clock" title={text('proofManyTitle')}>
        {words.many(view.until === null ? null : clockTime(view.until))}
      </Callout>
    );
  }
  if (view.code === 'verification_down') {
    return (
      <Callout tone="warning" title={text('proofDownTitle')} action={again}>
        {words.down}
      </Callout>
    );
  }
  return (
    <Callout
      tone="danger"
      icon={view.code === 'network' ? 'wifi-slash' : 'warning'}
      title={text(view.code === 'network' ? 'proofOfflineTitle' : 'actionFailedTitle')}
      action={again}
    >
      {text(view.code === 'network' ? 'actionFailedNetwork' : 'actionFailedServer')}
    </Callout>
  );
}

/** «K7M 4PX»: read in two halves, sent as one word. */
const inHalves = (code: string) => {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
};

function Code({ proof }: { proof: PhoneProof }) {
  const text = useMessagingText();
  const phone = useIsPhone();
  const code = proof.code ?? '';
  const message = `${proof.phrase} ${code}`;
  const open = () => {
    openOutside(whatsappUrl(proof.platformPhone, message, hasWhatsAppApp()));
  };
  const byHand = (
    <p data-testid="proof-by-hand" className="m-0 text-caption leading-body text-text-muted">
      {text('proofByHand', { message })}{' '}
      <bdi dir="ltr" className="tabular-nums">
        {nationalPhone(proof.platformPhone)}
      </bdi>
    </p>
  );
  return (
    <>
      <div className="flex flex-col items-center gap-2 rounded-control border border-border-default bg-bg-surface p-5 text-center">
        <span className="text-caption leading-body text-text-muted">
          {text('proofCodeUntil', { time: clockTime(Date.parse(proof.expiresAt)) })}
        </span>
        <bdi
          dir="ltr"
          data-testid="proof-code"
          className="font-mono text-heading-lg leading-heading font-bold tracking-widest"
        >
          {inHalves(code)}
        </bdi>
      </div>
      {phone ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-data leading-body">{text('proofPress')}</p>
          <Button variant="primary" size="lg" startIcon="share" onClick={open}>
            {text('proofSend')}
          </Button>
          {byHand}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="m-0 text-data leading-body">
            <strong className="font-semibold">{text('proofScanLead')}</strong>، {text('proofScan')}
          </p>
          <QrCode
            value={whatsappUrl(proof.platformPhone, message, false)}
            label={text('proofQrLabel')}
            className="size-(--shifa-width-60)"
          />
          <Button variant="secondary" startIcon="share" onClick={open}>
            {text('proofThisDevice')}
          </Button>
          {byHand}
        </div>
      )}
    </>
  );
}
