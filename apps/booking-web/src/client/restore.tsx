'use client';
// Signed in to an account that is being deleted (slice A-11b-06, spec A-11b criterion 6; the words of the
// app's own screen): nothing else of it answers until it is kept. Whoever deleted it on the web may
// have no app to change their mind in.
import type { PatientSession } from '@shifa/contracts';
import { Button, Callout } from '@shifa/ui/booking';
import { useState } from 'react';
import { dateIn, fullDate } from '../lib/time.ts';
import { Card } from '../ui/bits.tsx';
import { call, newId } from './call.ts';
import { ACTS, Title } from './look.tsx';
import { text } from './when.ts';

export function Restore({
  deletesOn,
  zone,
  onRestored,
  onLeave,
}: {
  deletesOn: string | null;
  zone: string;
  onRestored: () => Promise<boolean>;
  onLeave: () => Promise<boolean>;
}) {
  const [commandId] = useState(newId);
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  const doing = async (work: () => Promise<boolean>) => {
    setBusy(true);
    setLost(false);
    const done = await work();
    setLost(!done);
    setBusy(false);
  };
  const restore = async () => {
    const answer = await call<PatientSession>('POST', '/patient/account/restore', { commandId });
    // 410: erased meanwhile; the page asks who is signed in and begins again.
    if (answer.kind === 'ok' || (answer.kind === 'refused' && answer.status === 410)) {
      return onRestored();
    }
    return false;
  };
  return (
    <>
      <Title>{text('restoreTitle')}</Title>
      <Card>
        {deletesOn !== null && (
          <p className="m-0">
            {text('restoreWhen', { date: fullDate(dateIn(zone, new Date(deletesOn))) })}
          </p>
        )}
        <p className="m-0">{text('restoreText')}</p>
        {lost && (
          <div role="alert">
            <Callout tone="danger" icon="warning" title={text('failTitle')}>
              {text('notSent')}
            </Callout>
          </div>
        )}
        <div className={ACTS}>
          <Button variant="primary" size="lg" loading={busy} onClick={() => void doing(restore)}>
            {text('restore')}
          </Button>
          <Button variant="ghost" size="lg" disabled={busy} onClick={() => void doing(onLeave)}>
            {text('restoreNot')}
          </Button>
        </div>
      </Card>
    </>
  );
}
