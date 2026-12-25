// «جرّب على رقمي» (slice A-09-05; drawing `A09WhatsApp`, states `tryAsk`, `tested`; spec A-09 criterion
// 48): the owner writes to the clinic from their own phone as a patient does, and one trial message
// comes back to that phone alone.
import { WHATSAPP_RULES } from '@shifa/contracts';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  QrCode,
} from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { hasWhatsAppApp, openOutside, whatsappUrl } from '../appointments/links.ts';
import { useIsPhone } from '../auth/media.ts';
import { nationalPhone } from '../patients/format.ts';
import { useShell } from '../providers.tsx';
import { useCommand, useTrialState, type WhatsAppTest } from './data.ts';
import { Awaiting, QrPane, RefusalCallout } from './parts.tsx';
import { isolated, useMessagingText } from './text.ts';

function useTrial(tenantId: string, onStale: () => void) {
  const { shell } = useShell();
  const command = useCommand();
  const [started, setStarted] = useState<WhatsAppTest | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const begun = useRef(false);

  async function start() {
    setRefused(null);
    const outcome = await command.send((commandId) =>
      shell.api.POST('/messaging/whatsapp/test', { body: { commandId } }),
    );
    if (outcome.kind === 'ok') setStarted(outcome.data);
    else if (outcome.code !== 'busy') {
      setRefused(outcome.code);
      if (outcome.code === 'not_linked') onStale();
    }
  }
  useEffect(() => {
    // Opening the dialog is asking for the trial, once.
    if (begun.current) return;
    begun.current = true;
    void start();
  });

  const trial = useTrialState(tenantId, started);
  return { trial, refused, busy: command.busy, start };
}

export function TrialDialog({
  tenantId,
  onClose,
  onStale,
  onSent,
}: {
  tenantId: string;
  onClose: () => void;
  /** Nothing may be sent any more: read the state again. */
  onStale: () => void;
  /** The message went: the page shows it as the patient sees it. */
  onSent: (trial: WhatsAppTest) => void;
}) {
  const text = useMessagingText();
  const phone = useIsPhone();
  const { trial, refused, busy, start } = useTrial(tenantId, onStale);
  const done = useRef(onSent);
  useEffect(() => {
    done.current = onSent;
  });
  useEffect(() => {
    if (trial?.state === 'sent' || trial?.state === 'delivered') done.current(trial);
  }, [trial]);
  const failed = trial?.state === 'failed';
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('tryTitle')}
        description={text('tryText')}
        closeLabel={text('close')}
      >
        {refused === 'rate_limited' ? (
          <Callout tone="warning" title={text('tryRateTitle')}>
            {text('tryRateText', { count: WHATSAPP_RULES.testsPerHour })}
          </Callout>
        ) : refused !== null ? (
          <RefusalCallout code={refused} />
        ) : trial === null ? (
          <Awaiting>{text('tryPreparing')}</Awaiting>
        ) : failed ? (
          <Callout tone="danger" title={text('tryFailedTitle')}>
            {text('tryFailedText')}
          </Callout>
        ) : trial.state === 'sending' ? (
          <Awaiting>{text('trySending')}</Awaiting>
        ) : (
          <Ask trial={trial} phone={phone} />
        )}
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          {refused === 'network' && (
            <Button variant="primary" loading={busy} onClick={() => void start()}>
              {text('retry')}
            </Button>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function Ask({ trial, phone }: { trial: WhatsAppTest; phone: boolean }) {
  const text = useMessagingText();
  return (
    <>
      {phone ? (
        <Button
          variant="primary"
          startIcon="share"
          onClick={() => {
            openOutside(whatsappUrl(trial.phone, trial.keyword, hasWhatsAppApp()));
          }}
        >
          {text('tryOpenWhatsapp')}
        </Button>
      ) : (
        <QrPane>
          <QrCode
            value={whatsappUrl(trial.phone, trial.keyword, false)}
            label={text('tryQrLabel')}
          />
        </QrPane>
      )}
      <p className="m-0 text-data leading-body">
        {text(phone ? 'tryPhone' : 'tryScan', { phone: isolated(trial.phoneMasked) })}
      </p>
      <p className="m-0 text-caption leading-body text-text-muted">
        {text('tryByHand', { keyword: trial.keyword })}{' '}
        <bdi dir="ltr">{nationalPhone(trial.phone)}</bdi>
      </p>
      <Awaiting>{text('tryWaiting')}</Awaiting>
    </>
  );
}
