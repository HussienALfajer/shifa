// The questions of «واتساب العيادة» (slice A-09-05; drawing `A09WhatsApp`, states `unlinkAsk`, `other`,
// `resumeAsk`; spec A-09 criteria 14, 19): each says what happens before it happens, and a refusal
// stays in the dialog with what the owner may do about it.
import {
  Button,
  Callout,
  Checkbox,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
} from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../providers.tsx';
import { type Outcome, useCommand, type WhatsAppState } from './data.ts';
import { Points, RefusalCallout } from './parts.tsx';
import { isolated, momentOf, useMessagingText } from './text.ts';

interface Asked {
  state: WhatsAppState;
  onClose: () => void;
}

const closing = (onClose: () => void) => (open: boolean) => {
  if (!open) onClose();
};

export function UnlinkDialog({
  state,
  onClose,
  onDone,
  onStale,
}: Asked & { onDone: (state: WhatsAppState, moved: number) => void; onStale: () => void }) {
  const text = useMessagingText();
  const { shell } = useShell();
  const command = useCommand();
  const [refused, setRefused] = useState<string | null>(null);

  async function unlink() {
    setRefused(null);
    const outcome = await command.send(() =>
      shell.api.DELETE('/messaging/whatsapp', { body: { expectVersion: state.version } }),
    );
    if (outcome.kind === 'ok') {
      onDone(outcome.data.whatsapp, outcome.data.movedToTasks);
      return;
    }
    setRefused(outcome.code);
    if (outcome.code === 'stale' || outcome.code === 'not_linked') onStale();
  }

  return (
    <Dialog open onOpenChange={closing(onClose)}>
      <DialogContent
        title={text('unlinkTitle')}
        {...(state.phoneMasked === null
          ? {}
          : { description: text('unlinkNumber', { phone: isolated(state.phoneMasked) }) })}
        closeLabel={text('close')}
      >
        <Points
          items={[
            text('unlinkWaiting', { count: state.waiting }),
            text('unlinkKept', { count: state.optIns.count }),
            text('unlinkPhone'),
          ]}
        />
        <RefusalCallout code={refused} />
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant="danger"
            startIcon="x-circle"
            loading={command.busy}
            onClick={() => void unlink()}
          >
            {text('unlinkConfirm')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

export function OtherNumberDialog({ state, onClose, onGo }: Asked & { onGo: () => void }) {
  const text = useMessagingText();
  return (
    <Dialog open onOpenChange={closing(onClose)}>
      <DialogContent
        title={text('otherTitle')}
        description={text('otherText')}
        closeLabel={text('close')}
      >
        <Callout tone="warning" title={text('otherCount', { count: state.optIns.count })}>
          {text('otherWarn')}
        </Callout>
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button variant="primary" onClick={onGo}>
            {text('otherContinue')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

export function ResumeDialog({
  state,
  onClose,
  onDone,
  onStale,
}: Asked & { onDone: (state: WhatsAppState) => void; onStale: () => void }) {
  const text = useMessagingText();
  const { shell } = useShell();
  const command = useCommand();
  const [noWarning, setNoWarning] = useState(false);
  const [canSend, setCanSend] = useState(false);
  const [refused, setRefused] = useState<Extract<Outcome<never>, { kind: 'refused' }> | null>(null);

  async function resume() {
    setRefused(null);
    const outcome = await command.send((commandId) =>
      shell.api.POST('/messaging/whatsapp/resume', {
        body: { commandId, expectVersion: state.version },
      }),
    );
    if (outcome.kind === 'ok') {
      onDone(outcome.data);
      return;
    }
    setRefused(outcome);
    if (outcome.code !== 'network') onStale();
  }

  const until = refused?.until ?? null;
  return (
    <Dialog open onOpenChange={closing(onClose)}>
      <DialogContent
        title={text('resumeTitle')}
        description={text('resumeText')}
        closeLabel={text('close')}
      >
        <p className="m-0 text-data leading-body">{text('resumeCheck')}</p>
        <div className="flex flex-col">
          <Checkbox checked={noWarning} onCheckedChange={setNoWarning}>
            {text('resumeNoWarning')}
          </Checkbox>
          <Checkbox checked={canSend} onCheckedChange={setCanSend}>
            {text('resumeCanSend')}
          </Checkbox>
        </div>
        <p className="m-0 text-caption leading-body text-text-muted">{text('resumeAfter')}</p>
        {refused !== null &&
          (refused.code === 'still_paused' && until !== null ? (
            <RefusalCallout code="still_paused">
              {text('stillPaused', { until: momentOf(text, new Date(until).toISOString()) })}
            </RefusalCallout>
          ) : (
            <RefusalCallout code={refused.code} />
          ))}
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant="primary"
            disabled={!noWarning || !canSend}
            loading={command.busy}
            onClick={() => void resume()}
          >
            {text('stateResume')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
