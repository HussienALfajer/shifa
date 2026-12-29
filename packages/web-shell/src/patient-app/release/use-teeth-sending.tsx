// The teeth of a signed visit on their way to the patient, for the visit's bar (slice B-01-07;
// design/screens/dental-chart/clinic-signed): the same read, the same press and the same preview as in
// «ما يراه المريض».
import { type ReactNode, useState } from 'react';
import type { Visit } from '../../clinical/data.ts';
import { useDentalText } from '../../clinical/teeth/text.ts';
import { isShown } from './badges.tsx';
import { type ReleaseRead, useVisitRelease } from './data.ts';
import { SendTeeth } from './teeth-send.tsx';

export interface TeethSending {
  readonly read: ReleaseRead;
  readonly open: () => void;
  /** Null: there is nothing to say of it. */
  readonly bar: { readonly words: string | null; readonly action: string | null } | null;
  readonly dialog: ReactNode;
}

export function useTeethSending(tenantId: string, visit: Visit, online: boolean): TeethSending {
  const text = useDentalText();
  const read = useVisitRelease(tenantId, visit);
  const [isOpen, setOpen] = useState(false);
  const teeth = visit.state === 'signed' ? (read.data?.teeth ?? null) : null;
  let bar: TeethSending['bar'] = null;
  if (teeth !== null) {
    const { release, changes } = teeth;
    const { allowed, version, state } = release;
    const isChanged = isShown(release) && changes.length > 0;
    const may = allowed.includes('show') || (isChanged && allowed.includes('edit'));
    const sent = state === 'waiting_account' ? 'barKept' : 'barSent';
    bar = {
      words: isChanged ? text('barChanged') : isShown(release) ? text(sent) : null,
      action: may ? text(version === 0 ? 'send' : 'sendAgain') : null,
    };
  }
  return {
    read,
    open: () => {
      setOpen(true);
    },
    bar,
    dialog: isOpen && teeth !== null && (
      <SendTeeth
        tenantId={tenantId}
        visit={visit}
        teeth={teeth}
        account={read.data?.account ?? 'none'}
        online={online}
        onClose={() => {
          setOpen(false);
        }}
      />
    ),
  };
}
