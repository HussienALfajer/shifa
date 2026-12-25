// «توثيق رقمي» (slice A-09-05; drawing `A09Account`; spec A-09 criteria 28, 30): the signed-in person
// proves their own phone, from «حسابي» or from the chooser, where an invitation waits for it. Not
// proving it changes nothing of signing in.
import { Dialog, DialogContent } from '@shifa/ui';
import { useEffect, useRef } from 'react';
import { nationalPhone } from '../patients/format.ts';
import { useShell } from '../providers.tsx';
import { ProofPanel, useProof } from './proof.tsx';
import { isolated, useMessagingText } from './text.ts';

export function VerifyDialog({
  phoneE164,
  onClose,
  onVerified,
}: {
  phoneE164: string;
  onClose: () => void;
  onVerified: () => void;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const { view, begin } = useProof({
    start: () => shell.api.POST('/me/phone/verification'),
    read: (id) => shell.api.GET('/me/phone/verification/{id}', { params: { path: { id } } }),
    onVerified,
  });
  const begun = useRef(false);
  useEffect(() => {
    // Opening the dialog asks for the code, once.
    if (begun.current) return;
    begun.current = true;
    void begin();
  });
  const phone = nationalPhone(phoneE164);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('verifyTitle')}
        description={text('verifyNumber', { phone: isolated(phone) })}
        closeLabel={text('close')}
      >
        <ProofPanel
          view={view.kind === 'idle' ? { kind: 'starting' } : view}
          phone={phone}
          words={{
            hidden: text('verifyHidden'),
            other: text('verifyOther', { phone: isolated(phone) }),
            many: (time) =>
              time === null ? text('verifyManyNoTime') : text('verifyMany', { time }),
            down: text('verifyDown'),
          }}
          onAgain={() => void begin()}
        />
      </DialogContent>
    </Dialog>
  );
}
