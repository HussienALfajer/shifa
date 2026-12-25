'use client';
// An account that is being deleted (spec A-11b criteria 6, 51; slice A-11b-04): its number was proven,
// and until it is taken back nothing else of it answers.
import type { PatientSession } from '@shifa/contracts';
import { Button, Callout } from '@shifa/ui/booking';
import { useState } from 'react';
import { dateIn } from '../lib/time.ts';
import { Card } from '../ui/bits.tsx';
import { call, newId } from './call.ts';
import { StepActs, Title } from './look.tsx';
import { dayOf, text } from './when.ts';

export function Restoring({
  deletesOn,
  zone,
  onOpen,
  onBack,
}: {
  deletesOn: string | null;
  zone: string;
  onOpen: () => Promise<boolean>;
  onBack: () => void;
}) {
  const [commandId] = useState(newId);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const restore = async () => {
    setBusy(true);
    setFailed(false);
    const answer = await call<PatientSession>('POST', '/patient/account/restore', { commandId });
    if (answer.kind !== 'ok' || !(await onOpen())) setFailed(true);
    setBusy(false);
  };
  return (
    <>
      <Title>{text('restoreTitle')}</Title>
      <Card>
        <p className="m-0">
          {deletesOn === null
            ? text('restoreBody')
            : text('restoreBodyOn', { day: dayOf(zone, dateIn(zone, new Date(deletesOn))) })}
        </p>
        {failed && (
          <div role="alert">
            <Callout tone="danger" icon="warning" title={text('failTitle')}>
              {text('notSent')}
            </Callout>
          </div>
        )}
        <StepActs>
          <Button variant="primary" size="lg" loading={busy} onClick={() => void restore()}>
            {text('restoreIt')}
          </Button>
          <Button onClick={onBack}>{text('changeNumber')}</Button>
        </StepActs>
      </Card>
    </>
  );
}
