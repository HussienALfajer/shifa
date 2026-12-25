'use client';
// What holds a step up, said above its button (slice A-11a-05): a line that was lost, a crowd, too many
// tries, the proof that is down, a new privacy text.
import { Callout } from '@shifa/ui/booking';
import { phoneIn } from '../lib/say.ts';
import { ACTS, CallUs, TooMany } from './look.tsx';
import type { Trouble } from './refusals.ts';
import { text } from './when.ts';

export function TroubleCallout({
  trouble,
  phone,
  zone,
}: {
  trouble: Trouble;
  phone: string | null;
  zone: string;
}) {
  const at = phone === null ? undefined : { phone: phoneIn(phone) };
  switch (trouble.kind) {
    case 'many':
      return <TooMany zone={zone} until={trouble.until} phone={phone} />;
    case 'busy':
      return (
        <Callout tone="info" icon="clock" title={text('busyTitle')}>
          {text(at ? 'busyBody' : 'busyBodyNoPhone', at)}
        </Callout>
      );
    case 'down':
      return (
        <Callout tone="warning" icon="phone" title={text('downTitle')}>
          {text(at ? 'downBody' : 'downBodyNoPhone', at)}
        </Callout>
      );
    case 'fail':
      return (
        <Callout tone="danger" icon="warning" title={text('failTitle')}>
          {text('failBody')}
        </Callout>
      );
    case 'privacy':
      return (
        <Callout tone="info" title={text('privacyChanged')}>
          {text('agreeNewNote')}
        </Callout>
      );
    case 'badPhone':
      return null;
    case 'lost':
      return (
        <Callout tone="danger" icon="warning" title={text('failTitle')}>
          {text('notSent')}
        </Callout>
      );
  }
}

export function TroubleNote({
  booking: { trouble, shop },
}: {
  booking: {
    trouble: Trouble | null;
    shop: { phone: string | null; branch: { timeZone: string } };
  };
}) {
  if (trouble === null) return null;
  return (
    <>
      <div role="alert">
        <TroubleCallout trouble={trouble} phone={shop.phone} zone={shop.branch.timeZone} />
      </div>
      {(trouble.kind === 'many' || trouble.kind === 'down') && shop.phone !== null && (
        // Trying again helps later; the clinic's phone helps now.
        <div className={ACTS}>
          <CallUs phone={shop.phone} />
        </div>
      )}
    </>
  );
}
