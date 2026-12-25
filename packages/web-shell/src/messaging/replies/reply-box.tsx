// A patient's reply in their appointment (slice A-09-06; `A09Replies` states `request`, `accepted`,
// `kept`, `unclear`): a request to cancel waits for a member, who accepts it or keeps the appointment;
// a reply that is neither word is read on the clinic's phone, never here. What the member did is said
// where the box stood, with the place it freed or the call that is now due.
import { Button, Callout } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import type { AppointmentDetail } from '../../appointments/data.ts';
import { telUrl } from '../../appointments/links.ts';
import { joined, longDay, useAppointmentText } from '../../appointments/text.ts';
import { dayIn, wallClock } from '../../appointments/time.ts';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { messagingKey, type Outcome, useCommand } from '../data.ts';
import { RefusalCallout } from '../parts.tsx';
import { type Reply, sendsMessages, useReplies } from '../reception-data.ts';
import { momentOf, useMessagingText } from '../text.ts';

export type Answered = 'accepted' | 'kept' | 'confirmed' | 'seen';

const BOX = 'flex flex-col gap-3 rounded-control border border-border-strong p-4';

export function ReplyBox({
  d,
  zone,
  tenantId,
  answered,
  onAnswered,
  onDetail,
  onReload,
  onFreed,
}: {
  d: AppointmentDetail;
  zone: string;
  tenantId: string;
  /** What the member did in this opening; the appointment itself is then read anew. */
  answered: Answered | null;
  onAnswered: (how: Answered) => void;
  /** The appointment as the answer changed it. */
  onDetail: (detail: AppointmentDetail) => void;
  onReload: () => void;
  /** Books the freed place for someone else; undefined without the right to. */
  onFreed: (() => void) | undefined;
}) {
  const text = useMessagingText();
  const days = useAppointmentText();
  const session = useSignedIn();
  const online = useOnline();
  const queryClient = useQueryClient();
  const { shell } = useShell();
  const { busy, send } = useCommand();
  const [pressed, setPressed] = useState<Answered | null>(null);
  const [refused, setRefused] = useState<{ code: string; who: string | undefined } | null>(null);
  const may = sendsMessages(session) && !isSupport(session);
  const replies = useReplies(tenantId, d.branchId, may && d.reply !== null);
  const reply = replies.data?.find((r) => r.appointment.id === d.id && r.kind !== 'late');
  const name = d.patient.displayName;
  const phone = d.patient.contactPhone;
  const manages = holds(session, 'appointments.manage');

  function settle<T>(how: Answered, outcome: Outcome<T>, ok: (data: T) => void) {
    setPressed(null);
    if (outcome.kind === 'ok') {
      setRefused(null);
      ok(outcome.data);
      onAnswered(how);
    } else {
      if (outcome.code === 'busy') return;
      setRefused({ code: outcome.code, who: outcome.who });
      if (outcome.code !== 'network') onReload();
    }
    void queryClient.invalidateQueries({ queryKey: messagingKey(tenantId) });
  }

  const at = (id: string) => ({ params: { path: { id } } });
  const accept = async (r: Reply) => {
    setPressed('accepted');
    const outcome = await send(
      () =>
        shell.api.POST('/appointments/{id}/cancel', {
          ...at(d.id),
          body: { reason: 'patient_request', expectedUpdatedAt: d.updatedAt, replyId: r.id },
        }),
      'accept',
    );
    settle('accepted', outcome, onDetail);
  };
  const confirm = async (r: Reply) => {
    setPressed('confirmed');
    const outcome = await send(
      () =>
        shell.api.POST('/appointments/{id}/confirm', {
          ...at(d.id),
          body: { channel: 'whatsapp', expectedUpdatedAt: d.updatedAt, replyId: r.id },
        }),
      'confirm',
    );
    settle('confirmed', outcome, onDetail);
  };
  const close = async (r: Reply, how: 'kept' | 'seen') => {
    setPressed(how);
    const outcome = await send(
      (commandId) =>
        how === 'kept'
          ? shell.api.POST('/messaging/replies/{id}/keep', { ...at(r.id), body: { commandId } })
          : shell.api.POST('/messaging/replies/{id}/seen', { ...at(r.id), body: { commandId } }),
      how,
    );
    settle(how, outcome, onReload);
  };

  const call = (variant: 'primary' | 'ghost' | 'secondary') =>
    phone !== null && (
      <Button
        variant={variant}
        startIcon="phone"
        aria-label={text('callName', { name })}
        onClick={() => {
          window.location.href = telUrl(phone);
        }}
      >
        {text('call')}
      </Button>
    );

  if (answered === 'accepted') {
    const free = d.queue === null && Date.parse(d.start) > Date.now() && onFreed !== undefined;
    return (
      <>
        <Callout tone="success" title={text('replyAcceptedTitle')}>
          {text('replyAcceptedText')}
        </Callout>
        {free && (
          <section className={BOX} aria-label={text('replyFreedBook')}>
            <h3 className="m-0 text-data leading-body font-semibold">
              {text('replyFreed', { time: wallClock(d.start, zone) })}
            </h3>
            <p className="m-0 text-data leading-body">
              {joined(d.doctor.name, longDay(days, dayIn(d.start, zone)), d.type.name)}
            </p>
            <Button startIcon="calendar-plus" onClick={onFreed}>
              {text('replyFreedBook')}
            </Button>
          </section>
        )}
      </>
    );
  }
  if (answered === 'kept') {
    return (
      <Callout
        tone="warning"
        title={text('replyKeptTitle')}
        action={call('secondary') || undefined}
      >
        {text('replyKeptText')}
      </Callout>
    );
  }

  const handled =
    refused?.code === 'reply_handled' ? (
      <Callout tone="warning">
        {refused.who === undefined
          ? text('replyHandledPlain')
          : text('replyHandled', { name: refused.who })}
      </Callout>
    ) : (
      <RefusalCallout code={refused?.code ?? null} />
    );
  if (d.reply === null || reply === undefined) return refused === null ? null : handled;

  const when = momentOf(text, reply.at);
  const off = !online || busy;
  return (
    <>
      {handled}
      {reply.kind === 'cancel_request' ? (
        <section data-testid="reply-box" className={BOX} aria-label={text('markCancelRequested')}>
          <h3 className="m-0 text-data leading-body font-semibold">
            {text('replyBoxCancelTitle', { name })}
          </h3>
          <p className="m-0 text-data leading-body">{text('replyBoxCancelText', { when })}</p>
          {manages && (
            <Button
              variant="danger"
              startIcon="x-circle"
              loading={pressed === 'accepted'}
              disabled={off || !d.allowed.cancel}
              onClick={() => void accept(reply)}
            >
              {text('replyAccept')}
            </Button>
          )}
          <Button
            loading={pressed === 'kept'}
            disabled={off}
            onClick={() => void close(reply, 'kept')}
          >
            {text('replyKeep')}
          </Button>
          {call('ghost')}
          <p className="m-0 text-caption leading-body text-text-muted">
            {text('replyBoxCancelFoot')}
          </p>
        </section>
      ) : (
        <section data-testid="reply-box" className={BOX} aria-label={text('markUnclearReply')}>
          <h3 className="m-0 text-data leading-body font-semibold">
            {text('replyBoxUnclearTitle', { name })}
          </h3>
          <p className="m-0 text-data leading-body">{text('replyBoxUnclearText', { when })}</p>
          <div className="flex flex-wrap items-center gap-2">
            {call('primary')}
            {manages && d.allowed.confirm && (
              <Button
                startIcon="check"
                loading={pressed === 'confirmed'}
                disabled={off}
                onClick={() => void confirm(reply)}
              >
                {text('replyConfirm')}
              </Button>
            )}
            <Button
              variant="ghost"
              loading={pressed === 'seen'}
              disabled={off}
              onClick={() => void close(reply, 'seen')}
            >
              {text('replySeen')}
            </Button>
          </div>
        </section>
      )}
    </>
  );
}

/** The mark beside the status while the reply waits. */
export const REPLY_MARK = {
  cancel_requested: { word: 'markCancelRequested', tone: 'warning', icon: 'warning' },
  unclear: { word: 'markUnclearReply', tone: 'info', icon: 'info' },
} as const;
