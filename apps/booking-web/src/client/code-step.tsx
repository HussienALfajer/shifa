'use client';
// Proving the phone (slice A-11a-05, spec A-11a criteria 18, 32; drawings `A11Book` and `A11My`: `code`,
// `late`, `hidden`, `other`, `expired`, `birth`, `birthNo`): the code to send, the wait for it, and the
// birth year an account asks on a new device. No answer here says whose account it is.
import type { PatientSignIn, PhoneProof } from '@shifa/contracts';
import { Button, Callout, Input, QrCode, Spinner } from '@shifa/ui/booking';
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import { ltr } from '../lib/ltr.ts';
import { phoneIn } from '../lib/say.ts';
import { Card, LinkButton } from '../ui/bits.tsx';
import { type Answer, call, deviceTime } from './call.ts';
import { CAPTION, CallUs, codeWords, StepActs, Title } from './look.tsx';
import { Restore } from './restore.tsx';
import { text, timeOf } from './when.ts';

const POLL = 3000;
/** Longer than sending a message takes. */
const LATE = 90_000;

export interface ProvingProps {
  proof: PhoneProof;
  /** The number typed, and the clinic's own. */
  phone: string;
  clinicPhone: string | null;
  zone: string;
  /** Under the wait: what follows once the message arrives. */
  waiting: string;
  expired: string;
  busy: boolean;
  /** What stopped a new code. */
  trouble: ReactNode;
  onRead?: ((read: PatientSignIn) => void) | undefined;
  /** The account is open: false asks again. */
  onOpen: () => Promise<boolean>;
  onNewCode: () => void;
  onChangeNumber: () => void;
}

/** The proof read every three seconds while the page is in front, and at once when it comes back. */
function useSignIn(id: string, onRead: (read: PatientSignIn) => Promise<boolean>) {
  const [read, setRead] = useState<PatientSignIn | null>(null);
  const [gone, setGone] = useState(false);
  const settled = useEffectEvent((next: PatientSignIn) => onRead(next));
  const asks = read?.next === 'birth_year' || read?.next === 'restore';
  const over = gone || read?.state === 'expired' || asks;
  useEffect(() => {
    if (over) return;
    let left = false;
    let asking = false;
    const ask = async () => {
      if (asking || document.visibilityState === 'hidden') return;
      asking = true;
      const answer = await call<PatientSignIn>('GET', `/patient/sign-in/${id}`);
      if (left) return;
      if (answer.kind === 'ok') {
        setRead(answer.data);
        await settled(answer.data);
      } else if (answer.kind === 'refused' && answer.status === 404) setGone(true);
      asking = false;
    };
    void ask();
    const timer = setInterval(() => void ask(), POLL);
    const back = () => void ask();
    document.addEventListener('visibilitychange', back);
    return () => {
      left = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [id, over]);
  return { read, setRead, gone };
}

export const isHandset = (): boolean => /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent);

export const messageOf = ({ phrase, code }: PhoneProof): string => `${phrase} ${code ?? ''}`.trim();
export const whatsAppLink = (proof: PhoneProof): string =>
  `https://wa.me/${proof.platformPhone.replace(/\D/g, '')}?text=${encodeURIComponent(messageOf(proof))}`;

export function Proving(props: ProvingProps) {
  const { proof, busy, onOpen, onRead, onNewCode, onChangeNumber, clinicPhone } = props;
  const { read, setRead, gone } = useSignIn(proof.id, async (next) => {
    onRead?.(next);
    return next.next === 'open' ? onOpen() : true;
  });
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setLate(true);
    }, LATE);
    return () => {
      clearTimeout(timer);
    };
  }, [proof.id]);
  if (read?.next === 'birth_year') {
    return <BirthYear id={proof.id} read={read} {...props} onRead={setRead} />;
  }
  if (read?.next === 'restore') {
    return (
      <Restore
        deletesOn={read.deletesOn}
        zone={props.zone}
        onRestored={onOpen}
        onLeave={async () => {
          const answer = await call('DELETE', '/patient/session');
          if (answer.kind === 'lost') return false;
          onChangeNumber();
          return true;
        }}
      />
    );
  }
  const state = gone || proof.code === null ? 'expired' : (read?.state ?? 'waiting');
  const again = state === 'wrong_sender' || state === 'expired';
  return (
    <>
      <Title>{text('codeTitle')}</Title>
      <Card>
        {(state === 'waiting' || state === 'wrong_sender' || state === 'verified') && (
          <CodeToSend {...props} />
        )}
        <div role="status" className="empty:hidden">
          <Standing {...props} state={state} late={late} />
        </div>
        {props.trouble}
        {state === 'hidden_number' && (
          <StepActs>
            <CallUs phone={clinicPhone} />
          </StepActs>
        )}
        {(again || state === 'hidden_number') && (
          <StepActs>
            {again && (
              <Button variant="primary" loading={busy} onClick={onNewCode}>
                {text('newCode')}
              </Button>
            )}
            <Button onClick={onChangeNumber}>{text('changeNumber')}</Button>
          </StepActs>
        )}
      </Card>
      {!again && state !== 'hidden_number' && <StepActs onBack={onChangeNumber}>{null}</StepActs>}
    </>
  );
}

function Standing({
  state,
  late,
  phone,
  clinicPhone,
  expired,
}: ProvingProps & { state: string; late: boolean }) {
  switch (state) {
    case 'hidden_number':
      return (
        <Callout tone="warning" icon="eye-slash" title={text('hiddenTitle')}>
          {clinicPhone === null
            ? text('hiddenBodyNoPhone')
            : text('hiddenBody', { phone: phoneIn(clinicPhone) })}
        </Callout>
      );
    case 'wrong_sender':
      return (
        <Callout tone="warning" title={text('otherTitle')}>
          {text('otherBody')}
        </Callout>
      );
    case 'expired':
      return (
        <Callout tone="warning" icon="clock" title={text('expiredTitle')}>
          {expired}
        </Callout>
      );
    default:
      return late ? (
        <Callout tone="info" icon="clock" title={text('lateTitle')}>
          {text('lateBody', { phone: ltr(phone) })}
        </Callout>
      ) : null;
  }
}

function CodeToSend({ proof, zone, waiting }: ProvingProps) {
  const [handset, setHandset] = useState(true);
  // Known in the browser alone.
  useEffect(() => {
    setHandset(isHandset());
  }, []);
  const link = whatsAppLink(proof);
  return (
    <>
      <div className="flex flex-col items-center gap-2 rounded-control border border-border-default bg-bg-surface-raised p-4 text-center">
        <span className={CAPTION}>
          {text('codeLabel', { time: timeOf(zone, proof.expiresAt) })}
        </span>
        <span className="font-mono text-heading-lg leading-heading font-bold tracking-wide">
          {codeWords(proof.code ?? '')}
        </span>
      </div>
      {handset ? (
        <>
          <p className="m-0">{text('pressSend')}</p>
          <LinkButton href={link} icon="share" variant="primary" size="lg" wide>
            {text('sendCode')}
          </LinkButton>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="m-0">
            <b className="font-semibold">{text('scanTitle')}</b>
            {text('scanBody')}
          </p>
          <QrCode value={link} label={text('qrLabel')} className="size-(--shifa-width-48)" />
          <LinkButton href={link} icon="share">
            {text('whatsAppHere')}
          </LinkButton>
        </div>
      )}
      <span className={CAPTION}>
        {text('sendYourself', { phrase: messageOf(proof), phone: phoneIn(proof.platformPhone) })}
      </span>
      <div className="flex items-center gap-3 border-t border-border-default pt-4 text-data leading-body">
        <Spinner size="sm" label={text('waiting')} />
        <span>{waiting}</span>
      </div>
    </>
  );
}

function BirthYear({
  id,
  read,
  onRead,
  onOpen,
  clinicPhone,
}: Omit<ProvingProps, 'onRead'> & {
  id: string;
  read: PatientSignIn;
  onRead: (read: PatientSignIn) => void;
}) {
  const [year, setYear] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  const none = read.attemptsLeft === 0;
  const send = async (body: { year: number } | { newHolder: true }) => {
    setBusy(true);
    setLost(false);
    const answer: Answer<PatientSignIn> = await call(
      'POST',
      `/patient/sign-in/${id}/birth-year`,
      body,
    );
    if (answer.kind === 'ok') {
      if (answer.data.next === 'restore') onRead(answer.data);
      else setLost(!(await onOpen()));
    } else if (answer.kind === 'lost') setLost(true);
    else if (answer.error.code === 'year_wrong') {
      const attemptsLeft = answer.error.attemptsLeft ?? 0;
      setError(text('birthWrong', { count: attemptsLeft }));
      onRead({ ...read, attemptsLeft });
    } else if (answer.status === 410 || answer.status === 404) {
      // Its answer was lost on the way: the account may be open already.
      if (!(await onOpen())) onRead({ ...read, state: 'expired', next: null });
    } else setLost(true);
    setBusy(false);
  };
  const check = () => {
    const typed = Number(year.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
    if (Number.isInteger(typed) && typed >= 1900 && typed <= 2100) void send({ year: typed });
    else setError(text('birthNeed'));
  };
  const fresh = (
    <Button
      variant={none ? 'primary' : 'ghost'}
      size="lg"
      loading={busy && none}
      onClick={() => {
        void send({ newHolder: true });
      }}
    >
      {text('newToMe')}
    </Button>
  );
  return (
    <>
      <Title>{text('birthTitle')}</Title>
      <Card>
        {none ? (
          <Callout tone="warning" title={text('birthNoTitle')}>
            {text('birthNoBody')}
          </Callout>
        ) : (
          <>
            <p className="m-0">
              {text(read.birthYearOf === 'family' ? 'birthBodyFamily' : 'birthBody')}
            </p>
            <Input
              inputMode="numeric"
              dir="ltr"
              label={text('birthLabel')}
              hint={text('birthHint')}
              placeholder="1990"
              maxLength={4}
              value={year}
              error={error}
              onValueChange={(next) => {
                setYear(next);
                setError(undefined);
              }}
            />
          </>
        )}
        {lost && (
          <Callout tone="danger" icon="warning" title={text('failTitle')}>
            {text('notSent')}
          </Callout>
        )}
        <StepActs>
          {!none && (
            <Button variant="primary" size="lg" loading={busy} onClick={check}>
              {text('next')}
            </Button>
          )}
          {fresh}
          {none && <CallUs phone={clinicPhone} size="lg" />}
        </StepActs>
        <span className={CAPTION}>{text('newToMeNote')}</span>
      </Card>
    </>
  );
}

/** How long the code still counts, in the device's own time. */
export const isProofOver = (proof: PhoneProof): boolean =>
  deviceTime(proof.expiresAt) <= Date.now();
