'use client';
// Proving the number of an account to delete (slice A-11b-06, drawing `A11bDelete`: `code`, `wait`, `claim`,
// `expired`): the message the server worded, sent from WhatsApp, or a code any reception confirms
// without being told what it is for.
import { normalisePhone } from '@shifa/contracts/phone';
import { Button, Callout, QrCode, Spinner } from '@shifa/ui/booking';
import { useEffect, useState } from 'react';
import { ltr } from '../lib/ltr.ts';
import { phoneIn, phoneWords } from '../lib/say.ts';
import { Card, LinkButton } from '../ui/bits.tsx';
import { isHandset, messageOf, whatsAppLink } from './code-step.tsx';
import { CAPTION, codeWords, StepActs, Title } from './look.tsx';
import { type StepProps, ZONE } from './use-deletion.ts';
import { text, timeOf } from './when.ts';

/** Longer than sending a message takes. */
const LATE = 90_000;

/** «0930 012 345», however it was typed. */
export function typedPhone(typed: string): string {
  const found = normalisePhone(typed);
  return found.ok ? phoneWords(found.e164).replaceAll(' ', '\u00a0') : typed;
}

export function DeleteCode({ deletion, said }: StepProps) {
  const { proof, busy, opened, showClaim } = deletion;
  const [handset, setHandset] = useState(true);
  // Known in the browser alone.
  useEffect(() => {
    setHandset(isHandset());
  }, []);
  if (proof === null) return null;
  const link = whatsAppLink(proof);
  return (
    <>
      <Title>{text('delProveTitle')}</Title>
      <Card>
        <p className="m-0">
          {text('delCode', { time: timeOf(ZONE, proof.expiresAt) })}{' '}
          <b className="font-bold">{codeWords(proof.code ?? '')}</b>
        </p>
        {handset ? (
          <p className="m-0">{text('pressSend')}</p>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="m-0">
              <b className="font-semibold">{text('scanTitle')}</b>
              {text('scanBody')}
            </p>
            <QrCode value={link} label={text('qrLabel')} className="size-(--shifa-width-48)" />
          </div>
        )}
        <span className={CAPTION}>
          {text('sendYourself', { phrase: messageOf(proof), phone: phoneIn(proof.platformPhone) })}
        </span>
        <Standing deletion={deletion} />
        {said}
        <StepActs>
          <LinkButton
            href={link}
            variant={handset ? 'primary' : 'secondary'}
            size="lg"
            onClick={opened}
          >
            {text(handset ? 'delOpenWhatsApp' : 'whatsAppHere')}
          </LinkButton>
          <Button variant="ghost" size="lg" loading={busy} onClick={() => void showClaim()}>
            {text('delNoWhatsApp')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}

export function DeleteWait({ deletion, said }: StepProps) {
  const { proof, phone, busy, again, showClaim, read } = deletion;
  const late = useLate(proof?.id);
  if (proof === null) return null;
  // Another message would hide the number again: only a reception settles it.
  const hidden = read?.state === 'hidden_number';
  const stuck = late || (read !== null && read.state !== 'waiting' && read.state !== 'verified');
  return (
    <>
      <Title>{text('delWaitTitle')}</Title>
      <Card>
        <p className="m-0">
          {text('delWaitBody', {
            code: codeWords(proof.code ?? ''),
            phone: ltr(typedPhone(phone)),
          })}
        </p>
        <Spinner size="md" delay={0} label={text('delWaitTitle')} />
        <Standing deletion={deletion} late={late} />
        {said}
        <StepActs>
          {stuck && (
            <Button
              variant={hidden ? 'primary' : 'secondary'}
              size="lg"
              loading={busy}
              onClick={() => void showClaim()}
            >
              {text('delShowClaim')}
            </Button>
          )}
          <LinkButton href={whatsAppLink(proof)} size="lg">
            {text('delOpenAgain')}
          </LinkButton>
          <Button variant="ghost" size="lg" onClick={again}>
            {text('changeNumber')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}

function useLate(id: string | undefined): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => {
      setLate(true);
    }, LATE);
    return () => {
      clearTimeout(timer);
    };
  }, [id]);
  return late;
}

/** What the message said on arrival, when it did not settle the number. */
function Standing({
  deletion: { read, phone },
  late = false,
}: Pick<StepProps, 'deletion'> & { late?: boolean }) {
  return (
    <div role="status" className="empty:hidden">
      {read?.state === 'hidden_number' ? (
        <Callout tone="warning" icon="eye-slash" title={text('hiddenTitle')}>
          {text('delHidden')}
        </Callout>
      ) : read?.state === 'wrong_sender' ? (
        <Callout tone="warning" title={text('otherTitle')}>
          {text('otherBody')}
        </Callout>
      ) : late ? (
        <Callout tone="info" icon="clock" title={text('lateTitle')}>
          {text('delLate', { phone: ltr(typedPhone(phone)) })}
        </Callout>
      ) : null}
    </div>
  );
}

export function DeleteClaim({ deletion: { claim, hideClaim } }: StepProps) {
  if (claim === null) return null;
  return (
    <>
      <Title>{text('delClaimTitle')}</Title>
      <Card>
        <QrCode
          value={claim.qr}
          label={text('delClaimQr')}
          className="mx-auto size-(--shifa-width-48)"
        />
        <p className="m-0">
          {text('delClaimCode', {
            code: codeWords(claim.code),
            time: timeOf(ZONE, claim.expiresAt),
          })}
        </p>
        <p className={CAPTION}>{text('delClaimNote')}</p>
        <StepActs onBack={hideClaim}>{null}</StepActs>
      </Card>
    </>
  );
}

export function DeleteExpired({
  deletion: { busy, trouble, newCode, again },
  rules,
  said,
}: StepProps) {
  return (
    <>
      <Title>{text('delProveTitle')}</Title>
      <Card>
        {trouble?.kind !== 'many' && (
          <Callout tone="warning" icon="clock" title={text('delExpiredTitle')}>
            {text('delExpiredBody', { count: rules.minutes })}
          </Callout>
        )}
        {said}
        <StepActs>
          <Button variant="primary" size="lg" loading={busy} onClick={() => void newCode()}>
            {text('newCode')}
          </Button>
          <Button variant="ghost" size="lg" onClick={again}>
            {text('changeNumber')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}
