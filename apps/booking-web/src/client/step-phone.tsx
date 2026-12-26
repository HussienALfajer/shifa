'use client';
// Step 3 (slice A-11a-05, drawing `A11Book`: `phone`, `phoneErr`, `inApp`): the phone with the consent,
// and the way out of a browser inside another app, which WhatsApp does not come back to.
import { normalisePhone } from '@shifa/contracts/phone';
import { Button, Checkbox, Input } from '@shifa/ui/booking';
import { useEffect, useRef, useState } from 'react';
import { browserLink } from '../lib/links.ts';
import { ltr } from '../lib/ltr.ts';
import { phoneWords } from '../lib/say.ts';
import { Card, callHref, LinkButton, TEXT_LINK } from '../ui/bits.tsx';
import { CAPTION, StepActs, Title } from './look.tsx';
import { TroubleNote } from './trouble.tsx';
import type { Booking } from './use-booking.ts';
import { text } from './when.ts';

export const isPhone = (typed: string): boolean => normalisePhone(typed).ok;
const digits = (typed: string): number => typed.replace(/[^\d٠-٩۰-۹]/g, '').length;
export const PHONE_EXAMPLE = '0930 012 345';

/**
 * Runs `then` once the press that took the focus away is over: an error shown between a press and
 * its release moves what is under the finger, and the press is lost. With a mouse the focus goes
 * while the button is down; with a finger after the release, just before the click: the timer lets
 * the click come first.
 */
function useAfterPress(): (then: () => void) => void {
  const down = useRef(false);
  const waiting = useRef<(() => void) | null>(null);
  useEffect(() => {
    const press = () => {
      down.current = true;
    };
    const release = () => {
      down.current = false;
      const then = waiting.current;
      waiting.current = null;
      if (then !== null) setTimeout(then, 0);
    };
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);
    return () => {
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', release, true);
      document.removeEventListener('pointercancel', release, true);
    };
  }, []);
  return (then) => {
    if (down.current) waiting.current = then;
    else setTimeout(then, 0);
  };
}

export function PhoneField({
  label,
  hint,
  value,
  refused,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  refused: boolean;
  onChange: (value: string) => void;
}) {
  const [left, setLeft] = useState(false);
  const afterPress = useAfterPress();
  const wrong = refused || (left && digits(value) > 0 && !isPhone(value));
  return (
    <Input
      type="tel"
      inputMode="tel"
      dir="ltr"
      startIcon="phone"
      label={label}
      hint={hint}
      value={value}
      autoComplete="tel"
      maxLength={24}
      error={
        !wrong
          ? undefined
          : refused && isPhone(value)
            ? text('phoneRefused')
            : text('phoneBad', { example: ltr(PHONE_EXAMPLE) })
      }
      onBlur={() => {
        afterPress(() => {
          setLeft(true);
        });
      }}
      onValueChange={(next) => {
        setLeft(false);
        onChange(next);
      }}
    />
  );
}

export function StepPhone({ booking }: { booking: Booking }) {
  const { draft, trouble, busy, update, go, prove, shop, version } = booking;
  if (draft === null) return null;
  const { phone } = draft;
  const agreed = draft.agreed === version;
  return (
    <>
      <Title>{text('phoneTitle')}</Title>
      <Card>
        <PhoneField
          label={text('phoneLabel')}
          hint={text('phoneHint')}
          value={phone}
          refused={trouble?.kind === 'badPhone'}
          onChange={(next) => {
            update({ phone: next, proof: null });
          }}
        />
        <Checkbox
          checked={agreed}
          description={text('agreeNote')}
          onCheckedChange={(next) => {
            update({ agreed: next ? version : null });
          }}
        >
          {text('agree')}
        </Checkbox>
        <a href="/privacy" target="_blank" rel="noopener" className={TEXT_LINK}>
          {text('readPrivacy')}
        </a>
      </Card>
      <TroubleNote booking={booking} />
      <StepActs
        onBack={() => {
          go('who');
        }}
      >
        <Button
          variant="primary"
          size="lg"
          loading={busy}
          disabled={!agreed || !isPhone(phone)}
          onClick={() => {
            void prove();
          }}
        >
          {text('next')}
        </Button>
      </StepActs>
      {shop.phone !== null && (
        <p className={CAPTION}>
          {text('noWhatsApp')}{' '}
          <a href={callHref(shop.phone)} dir="ltr" className="text-brand-primary underline">
            {phoneWords(shop.phone)}
          </a>
        </p>
      )}
    </>
  );
}

export function StepInApp({ booking }: { booking: Booking }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const url = booking.link();
  const copy = () => {
    // Refused inside some of these browsers: then the link is there to copy by hand.
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(url))
      .then(
        () => {
          setCopied('yes');
        },
        () => {
          setCopied('no');
        },
      );
  };
  return (
    <>
      <Title>{text('inAppTitle')}</Title>
      <Card>
        <p className="m-0">{text('inAppBody')}</p>
        <StepActs>
          <LinkButton href={browserLink(url, navigator.userAgent)} variant="primary" size="lg">
            {text('openBrowser')}
          </LinkButton>
          <Button size="lg" startIcon="copy" onClick={copy}>
            {text('copyLink')}
          </Button>
        </StepActs>
        <p role="status" className={CAPTION}>
          {copied === 'yes' && text('copied')}
          {copied === 'no' && text('copyFailed')}
        </p>
        {copied === 'no' && (
          <p dir="ltr" className="m-0 text-caption leading-body break-all select-all">
            {url}
          </p>
        )}
      </Card>
      <StepActs
        onBack={() => {
          booking.go('who');
        }}
      >
        {null}
      </StepActs>
    </>
  );
}
