'use client';
// «مواعيدي» before the phone is proven on this device (slice A-11a-05, drawing `A11My`: `signedOut`).
import type { PhoneProof, PrivacyText } from '@shifa/contracts';
import { Button } from '@shifa/ui/booking';
import { useEffect, useState } from 'react';
import { Card, TEXT_LINK } from '../ui/bits.tsx';
import { call } from './call.ts';
import { Proving } from './code-step.tsx';
import { keepSignIn, readSignIn, type SignIn } from './draft.ts';
import { CAPTION, StepActs, Title } from './look.tsx';
import type { Home } from './my-app.tsx';
import { type Trouble, troubleOf } from './refusals.ts';
import { isPhone, PhoneField } from './step-phone.tsx';
import { TroubleCallout } from './trouble.tsx';
import { text } from './when.ts';

export function MySignIn({ home, onOpen }: { home: Home; onOpen: () => Promise<boolean> }) {
  const [signIn, setSignIn] = useState<SignIn | null>(null);
  const [phone, setPhone] = useState('');
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(home.privacyVersion);
  useEffect(() => {
    const kept = readSignIn();
    if (kept === null) return;
    setSignIn(kept);
    setPhone(kept.phone);
  }, []);

  const start = async () => {
    setBusy(true);
    setTrouble(null);
    const body = { phone, privacyVersion: version };
    const answer = await call<PhoneProof>('POST', '/patient/sign-in', body);
    if (answer.kind === 'ok') {
      const next = { phone, proof: answer.data };
      keepSignIn(next);
      setSignIn(next);
    } else if (answer.kind === 'lost') setTrouble({ kind: 'lost' });
    else if (answer.status === 400) setTrouble({ kind: 'badPhone' });
    else {
      if (answer.error.code === 'privacy_changed') {
        const fresh = await call<PrivacyText>('GET', '/public/privacy');
        if (fresh.kind === 'ok') setVersion(fresh.data.version);
      }
      setTrouble(troubleOf(answer.status, answer.error));
    }
    setBusy(false);
  };
  const said = trouble !== null && (
    <div role="alert" className="empty:hidden">
      <TroubleCallout trouble={trouble} phone={home.phone} zone={home.zone} />
    </div>
  );

  if (signIn !== null) {
    return (
      <Proving
        key={signIn.proof.id}
        proof={signIn.proof}
        phone={signIn.phone}
        clinicPhone={home.phone}
        zone={home.zone}
        waiting={text('waitingBodyMine')}
        expired={text('expiredBodyMine')}
        busy={busy}
        trouble={said}
        onOpen={onOpen}
        onNewCode={() => void start()}
        onChangeNumber={() => {
          keepSignIn(null);
          setSignIn(null);
        }}
      />
    );
  }
  return (
    <>
      <Title>{text('mine')}</Title>
      <Card>
        <p className="m-0">{text('mineProve')}</p>
        <PhoneField
          label={text('minePhone')}
          value={phone}
          refused={trouble?.kind === 'badPhone'}
          onChange={setPhone}
        />
        {said}
        <StepActs>
          <Button
            variant="primary"
            size="lg"
            loading={busy}
            disabled={!isPhone(phone)}
            onClick={() => void start()}
          >
            {text('next')}
          </Button>
        </StepActs>
        <span className={CAPTION}>{text('mineDays')}</span>
        <span className={CAPTION}>
          {text('mineAgree')}{' '}
          <a href="/privacy" target="_blank" rel="noopener" className={TEXT_LINK}>
            {text('readPrivacy')}
          </a>
        </span>
      </Card>
    </>
  );
}
