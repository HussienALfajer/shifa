// What comes under the note of a signed visit: what was added since, and what of it goes to the patient's
// app (slices A-07-12, A-11b, B-01b, B-02-04).
import { ReleaseCards } from '../../patient-app/release/cards.tsx';
import type { useTeethSending } from '../../patient-app/release/use-teeth-sending.tsx';
import type { Visit } from '../data.ts';
import { ReleasePlans } from '../plans/release-plans.tsx';
import { AddendaCard } from './addenda.tsx';

export function SignedCards({
  tenantId,
  visit,
  online,
  around,
  sending,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  /** Runs a write; when it answers true the visit is read again. */
  around: (write: () => Promise<boolean>) => Promise<boolean>;
  sending: ReturnType<typeof useTeethSending>;
}) {
  if (visit.state !== 'signed') return null;
  return (
    <>
      <AddendaCard visit={visit} online={online} onAdded={around} />
      <ReleaseCards
        {...{ tenantId, visit, online }}
        read={sending.read}
        onSendTeeth={sending.open}
      />
      {visit.teeth !== null && <ReleasePlans {...{ tenantId, visit, online }} />}
    </>
  );
}
