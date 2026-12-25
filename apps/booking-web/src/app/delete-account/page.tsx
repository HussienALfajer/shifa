// `<site>/delete-account`: deleting an account without the app, at the platform's own name (slice A-11b-06,
// spec A-11b criterion 69; Google asks for a public address of it).
import { PATIENT_APP_RULES, PROOF_RULES } from '@shifa/contracts';
import type { Metadata } from 'next';
import { DeleteApp } from '../../client/delete-app.tsx';
import { text } from '../../lib/text.ts';
import { Frame } from '../../ui/frame.tsx';

export const metadata: Metadata = { title: text('titleDelete') };

export default function Page() {
  return (
    <Frame name={text('platformName')} slim mine={false}>
      <noscript>
        <p>{text('noScriptDelete')}</p>
      </noscript>
      <DeleteApp rules={{ days: PATIENT_APP_RULES.deletionDays, minutes: PROOF_RULES.minutes }} />
    </Frame>
  );
}
