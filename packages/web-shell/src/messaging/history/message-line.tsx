// One message in «الرسائل» (slice A-09-06): what it is about, by which way and when, what became of it
// and why, its text on asking, and «أعد الإرسال» in the appointment. A repeat of one that waits or
// arrived is refused by the server, and the card says which.
import { Button, MessageBubble, MessageState } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { useCommand } from '../data.ts';
import { refusalText } from '../parts.tsx';
import { type MessageHead, rereadMessaging, sendsMessages } from '../reception-data.ts';
import { type MessagingText, useMessagingText } from '../text.ts';
import { useMessageText } from './data.ts';
import {
  aboutOf,
  hasText,
  lineOf,
  type OptInState,
  resendOf,
  stateOf,
  waitsForMember,
  whyOf,
} from './words.ts';

export interface Resend {
  appointmentId: string;
  status: string;
  startsAt: string;
}

const REFUSED = {
  already_waiting: 'messagesAlreadyWaiting',
  already_sent: 'messagesAlreadySent',
  not_true_now: 'messagesNotTrue',
} as const;

const refusedText = (text: MessagingText, code: string) =>
  code in REFUSED ? text(REFUSED[code as keyof typeof REFUSED]) : refusalText(text, code);

export function MessageLine({
  m,
  items,
  tenantId,
  zone,
  resend,
  mayRead,
  optIn,
}: {
  m: MessageHead;
  optIn: OptInState;
  items: readonly MessageHead[];
  tenantId: string;
  zone: string;
  resend: Resend | undefined;
  mayRead: boolean;
}) {
  const text = useMessagingText();
  const [open, setOpen] = useState(false);
  const now = Date.now();
  const why = whyOf(text, m, optIn);
  const line = lineOf(text, m, now, optIn);
  const about = aboutOf(text, m, zone);
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
          <span className="text-data leading-body">{about}</span>
          {line !== '' && <span className="text-caption leading-body text-text-muted">{line}</span>}
        </div>
        <MessageState state={stateOf(m)} />
      </div>
      {why !== null && <p className="m-0 text-caption leading-body text-text-muted">{why}</p>}
      {open && <Text m={m} tenantId={tenantId} />}
      <div className="flex flex-wrap items-center gap-2">
        {mayRead && hasText(m) && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={open}
            aria-label={`${text(open ? 'messagesTextHide' : 'messagesTextShow')}: ${about}`}
            onClick={() => {
              setOpen(!open);
            }}
          >
            {text(open ? 'messagesTextHide' : 'messagesTextShow')}
          </Button>
        )}
        {resend && <SendAgain m={m} items={items} tenantId={tenantId} resend={resend} now={now} />}
      </div>
    </li>
  );
}

function Text({ m, tenantId }: { m: MessageHead; tenantId: string }) {
  const text = useMessagingText();
  const read = useMessageText(tenantId, m.id, true);
  if (read.isError) {
    return (
      <p role="alert" className="m-0 text-caption leading-body text-status-danger-fg">
        {text('messagesTextFailed')}
      </p>
    );
  }
  return (
    <MessageBubble
      text={read.data ?? ''}
      loading={read.data === undefined}
      note={m.state === 'waiting' || waitsForMember(m) ? text('messagesTextNext') : undefined}
    />
  );
}

function SendAgain({
  m,
  items,
  tenantId,
  resend,
  now,
}: {
  m: MessageHead;
  items: readonly MessageHead[];
  tenantId: string;
  resend: Resend;
  now: number;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const online = useOnline();
  const session = useSignedIn();
  const queryClient = useQueryClient();
  const { busy, send } = useCommand();
  const [said, setSaid] = useState<string | null>(null);
  const event = resendOf(m, items, resend, now);
  const again = async () => {
    if (event === null) return;
    const outcome = await send((commandId) =>
      shell.api.POST('/appointments/{id}/messages', {
        params: { path: { id: resend.appointmentId } },
        body: { commandId, event },
      }),
    );
    if (outcome.kind === 'refused') {
      if (outcome.code === 'busy') return;
      setSaid(refusedText(text, outcome.code));
      if (outcome.code === 'network') return;
    } else {
      setSaid(text(outcome.data.task === null ? 'messagesSentAgain' : 'messagesSentTask'));
    }
    // The card, the list, its count: all may have changed.
    rereadMessaging(queryClient, tenantId, outcome.kind === 'ok');
  };
  const offered = event !== null && sendsMessages(session);
  return (
    <>
      {offered && (
        <Button
          variant="ghost"
          size="sm"
          loading={busy}
          disabled={!online}
          onClick={() => void again()}
        >
          {text('messagesSendAgain')}
        </Button>
      )}
      {said !== null && (
        <span role="status" className="text-caption leading-body">
          {said}
        </span>
      )}
    </>
  );
}
