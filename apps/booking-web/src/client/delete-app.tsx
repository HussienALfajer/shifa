'use client';
// «احذف حسابك في شفاء» (slice A-11b-06, spec A-11b criterion 69, drawing `A11bDelete`): from the number to
// «بدأ الحذف», a step at a time, on the platform's own page. The proof is in `delete-proof.tsx`.
import type { DeletionAppointments } from '@shifa/contracts';
import {
  Button,
  Callout,
  DirectionProvider,
  Input,
  Radio,
  RadioGroup,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui/booking';
import { useState } from 'react';
import { ltr } from '../lib/ltr.ts';
import { dateIn, fullDate } from '../lib/time.ts';
import { Card } from '../ui/bits.tsx';
import { DeleteClaim, DeleteCode, DeleteExpired, DeleteWait, typedPhone } from './delete-proof.tsx';
import { ACTS, CAPTION, Offline, StepActs, Title, useOnline } from './look.tsx';
import { isPhone, PhoneField } from './step-phone.tsx';
import { TroubleCallout } from './trouble.tsx';
import {
  type DeleteRules,
  type Deletion,
  type StepProps,
  useDeletion,
  ZONE,
} from './use-deletion.ts';
import { text, timeOf } from './when.ts';

export function DeleteApp({ rules }: { rules: DeleteRules }) {
  const deletion = useDeletion();
  const online = useOnline();
  const props = { deletion, rules, said: <Said deletion={deletion} /> };
  return (
    <DirectionProvider dir="rtl">
      {!online && <Offline>{text('offlineMineFirst')}</Offline>}
      <Step {...props} />
    </DirectionProvider>
  );
}

function Step(props: StepProps) {
  switch (props.deletion.view) {
    case 'loading':
      return (
        <Card>
          <SkeletonGroup label={text('loading')}>
            <SkeletonText lines={4} />
          </SkeletonGroup>
        </Card>
      );
    case 'start':
      return <Start {...props} />;
    case 'code':
      return <DeleteCode {...props} />;
    case 'wait':
      return <DeleteWait {...props} />;
    case 'claim':
      return <DeleteClaim {...props} />;
    case 'expired':
      return <DeleteExpired {...props} />;
    case 'birth':
      return <Birth {...props} />;
    case 'stop':
      return <Stop {...props} />;
    case 'appointments':
    case 'failed':
      return <Confirm {...props} />;
    case 'held':
      return <Held {...props} />;
    case 'refused':
      return <Refused {...props} />;
    case 'done':
      return <Done {...props} />;
    case 'none':
      return <NoAccount {...props} />;
  }
}

function Said({ deletion: { trouble, start, busy } }: { deletion: Deletion }) {
  if (trouble === null || trouble.kind === 'badPhone') return null;
  return (
    <div role="alert">
      {trouble.kind === 'stopped' ? (
        <Callout tone="warning" icon="clock" title={text('delStopLead')}>
          {text('delClaimStopped')}
        </Callout>
      ) : trouble.kind === 'down' ? (
        // Nobody would read the message: a reception proves the number instead.
        <Callout tone="warning" title={text('downTitle')}>
          <div className="flex flex-col gap-3">
            {text('delDown')}
            <div className={ACTS}>
              <Button loading={busy} onClick={() => void start('reception')}>
                {text('delShowClaim')}
              </Button>
            </div>
          </div>
        </Callout>
      ) : trouble.kind === 'fail' ? (
        <Callout tone="danger" icon="warning" title={text('failTitle')}>
          {text('notSent')}
        </Callout>
      ) : (
        <TroubleCallout trouble={trouble} phone={null} zone={ZONE} />
      )}
    </div>
  );
}

function Start({ deletion, rules, said }: StepProps) {
  const { phone, setPhone, trouble, busy, start } = deletion;
  return (
    <>
      <Title>{text('delTitle')}</Title>
      <Card>
        <p className="m-0">{text('delIntro')}</p>
        <ul className="m-0 flex list-disc flex-col gap-2 ps-5">
          <li>{text('delPointErased', { count: rules.days })}</li>
          <li>{text('delPointKept')}</li>
          <li>{text('delPointBack', { count: rules.days })}</li>
        </ul>
        <PhoneField
          label={text('delPhone')}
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
            {text('delNext')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}

const yearOf = (typed: string): number =>
  Number(typed.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));

function Birth({ deletion, said }: StepProps) {
  const { read, busy, birthYear } = deletion;
  const [year, setYear] = useState('');
  const [error, setError] = useState<'need' | 'wrong' | null>(null);
  const check = () => {
    const typed = yearOf(year);
    if (!Number.isInteger(typed) || typed < 1900 || typed > 2100) {
      setError('need');
      return;
    }
    // Shown only while the step stays: a year that fits moves on.
    void birthYear(typed).then((wrong) => {
      if (wrong) setError('wrong');
    });
  };
  return (
    <>
      <Title>{text('delBirthTitle')}</Title>
      <Card>
        <p className="m-0">{text('delBirthBody')}</p>
        <Input
          inputMode="numeric"
          dir="ltr"
          label={text(read?.birthYearOf === 'family' ? 'delBirthYearFamily' : 'delBirthYear')}
          placeholder={text('delBirthExample', { year: '1985' })}
          maxLength={4}
          value={year}
          error={
            error === null
              ? undefined
              : error === 'need'
                ? text('birthNeed')
                : text('delBirthWrong', { count: read?.attemptsLeft ?? 0 })
          }
          onValueChange={(next) => {
            setYear(next);
            setError(null);
          }}
        />
        {said}
        <StepActs>
          <Button variant="primary" size="lg" loading={busy} onClick={check}>
            {text('delNext')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}

function Stop({ deletion: { busy, showClaim }, said }: StepProps) {
  return (
    <>
      <Title>{text('delStopTitle')}</Title>
      <Card>
        <Callout tone="warning" title={text('delStopLead')}>
          {text('delStopBody')}
        </Callout>
        {said}
        <StepActs>
          <Button variant="primary" size="lg" loading={busy} onClick={() => void showClaim()}>
            {text('delShowClaim')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}

/** «والمواعيد القادمة؟» or «تأكيد الحذف», and in their place what became of a request that was lost. */
function Confirm({ deletion, rules }: StepProps) {
  const { read, busy, failed, confirm, again } = deletion;
  const [choice, setChoice] = useState<DeletionAppointments>('keep');
  const upcoming = read?.plan?.upcoming ?? 0;
  const send = () => void confirm(choice);
  if (failed !== null) {
    const unsure = failed === 'unsure';
    return (
      <>
        <Title key="failed">{text(unsure ? 'delUnsureTitle' : 'delFailedTitle')}</Title>
        <Card>
          <Callout
            tone="danger"
            icon="warning"
            title={text(unsure ? 'delUnsureLead' : 'delFailedLead')}
          >
            {text(unsure ? 'delUnsureBody' : 'delFailedBody')}
          </Callout>
          <StepActs>
            <Button variant="primary" size="lg" loading={busy} onClick={send}>
              {text('tryAgain')}
            </Button>
          </StepActs>
        </Card>
      </>
    );
  }
  return (
    <>
      <Title key="confirm">{text(upcoming > 0 ? 'delApptsTitle' : 'delConfirmTitle')}</Title>
      <Card>
        <p className="m-0">
          {upcoming > 0
            ? text('delUpcoming', { count: upcoming })
            : text('delNoneUpcoming', { count: read?.plan?.days ?? rules.days })}
        </p>
        {upcoming > 0 && (
          <RadioGroup
            label={text('delApptsAsk')}
            value={choice}
            onValueChange={(next) => {
              setChoice(next === 'cancel' ? 'cancel' : 'keep');
            }}
          >
            <Radio value="keep">{text('delApptsKeep')}</Radio>
            <Radio value="cancel">{text('delApptsCancel')}</Radio>
          </RadioGroup>
        )}
        {read?.plan?.inOneClinic === true && <p className={CAPTION}>{text('delOneClinic')}</p>}
        <div className={ACTS}>
          <Button variant="danger" size="lg" loading={busy} onClick={send}>
            {text('delConfirm')}
          </Button>
          <Button variant="ghost" size="lg" disabled={busy} onClick={again}>
            {text('delStepBack')}
          </Button>
        </div>
      </Card>
    </>
  );
}

/** A reception alone confirmed the number: it waits a day, and is confirmed here again (ADR-0069). */
function Held({ deletion: { read } }: StepProps) {
  if (!read?.opensAt) return null;
  const at = (iso: string) => ({
    date: fullDate(dateIn(ZONE, new Date(iso))),
    time: timeOf(ZONE, iso),
  });
  return (
    <>
      <Title>{text('delHeldTitle')}</Title>
      <Card>
        <Callout tone="info" icon="clock" title={text('delHeldLead', at(read.opensAt))}>
          {text('delHeldBody')}
        </Callout>
        <p className="m-0">{text('delHeldStay', at(read.expiresAt))}</p>
      </Card>
    </>
  );
}

function Refused({ deletion: { again } }: StepProps) {
  return (
    <>
      <Title>{text('delRefusedTitle')}</Title>
      <Card>
        <Callout tone="warning" title={text('delRefusedLead')}>
          {text('delRefusedBody')}
        </Callout>
        <StepActs>
          <Button variant="primary" size="lg" onClick={again}>
            {text('delRefusedAgain')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}

function Done({ deletion: { read } }: StepProps) {
  const on = read?.deletion?.deletesOn;
  return (
    <>
      <Title>{text('delDoneTitle')}</Title>
      <Card>
        <Callout
          tone="success"
          icon="check-circle"
          title={
            on === undefined
              ? text('delDoneTitle')
              : text('delDoneLead', { date: fullDate(dateIn(ZONE, new Date(on))) })
          }
        >
          {text('delDoneBody')}
        </Callout>
      </Card>
    </>
  );
}

function NoAccount({ deletion: { phone, again } }: StepProps) {
  return (
    <>
      <Title>{text('delNoneTitle')}</Title>
      <Card>
        <p className="m-0">{text('delNoneBody', { phone: ltr(typedPhone(phone)) })}</p>
        <StepActs>
          <Button size="lg" onClick={again}>
            {text('delOther')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}
