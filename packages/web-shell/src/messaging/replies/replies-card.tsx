// «ردود تحتاجك» over the day's queue (slice A-09-06; `A09Replies` states `queue` and `late`): the
// branch's open replies, the soonest appointment first; nothing at all while there is none. «افتح»
// leads to the appointment, where it is decided; a reply after its appointment is only seen.
import { Badge, Button, Card } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { AppointmentDrawer } from '../../appointments/detail/detail-drawer.tsx';
import { isSupport } from '../../guard.ts';
import { useShell } from '../../providers.tsx';
import { useCommand } from '../data.ts';
import { RefusalCallout } from '../parts.tsx';
import { type Reply, repliesKey, sendsMessages, useReplies } from '../reception-data.ts';
import { useNow } from '../reception-frame.tsx';
import { momentOf, useMessagingText } from '../text.ts';

const TITLE = {
  cancel_request: 'replyCancel',
  unclear: 'replyUnclear',
  late: 'replyLate',
} as const;

export function RepliesCard({
  tenantId,
  branchId,
  timeZone,
}: {
  tenantId: string;
  branchId: string;
  timeZone: string;
}) {
  const text = useMessagingText();
  const session = useSignedIn();
  const online = useOnline();
  const now = useNow();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { busy, send } = useCommand();
  const [seeing, setSeeing] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const support = isSupport(session);
  const replies = useReplies(tenantId, branchId, sendsMessages(session) || support);
  const items = replies.data ?? [];

  async function seen(reply: Reply) {
    setSeeing(reply.id);
    const outcome = await send(
      (commandId) =>
        shell.api.POST('/messaging/replies/{id}/seen', {
          params: { path: { id: reply.id } },
          body: { commandId },
        }),
      reply.id,
    );
    setSeeing(null);
    // Another member saw it first: it is gone from the list, as asked.
    const code = outcome.kind === 'refused' ? outcome.code : null;
    setRefused(code === 'reply_handled' || code === 'busy' ? null : code);
    await queryClient.invalidateQueries({ queryKey: repliesKey(tenantId) });
  }

  const row = (reply: Reply) => {
    const name = reply.patient.name ?? text('nameHidden');
    const when = momentOf(text, reply.appointment.startsAt, now);
    const at = momentOf(text, reply.at, now);
    const doctor = reply.appointment.doctorName;
    return (
      <li key={reply.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col">
          <strong className="text-data leading-body font-medium break-words">
            {text(TITLE[reply.kind], { name })}
          </strong>
          <span className="text-caption leading-body text-text-muted">
            {doctor === null
              ? text('replyWhenPlain', { when, at })
              : text('replyWhen', { when, doctor, at })}
            {reply.kind === 'late' && ` · ${text('replyLateNote')}`}
          </span>
        </div>
        <div className="flex gap-2">
          {reply.kind === 'late' && !support && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={text('replySeenName', { name })}
              loading={seeing === reply.id}
              disabled={!online || busy}
              onClick={() => void seen(reply)}
            >
              {text('replySeen')}
            </Button>
          )}
          <Button
            size="sm"
            aria-label={text('replyOpenName', { name })}
            onClick={() => {
              setOpened(reply.appointment.id);
            }}
          >
            {text('replyOpen')}
          </Button>
        </div>
      </li>
    );
  };

  return (
    <>
      {items.length > 0 && (
        <section data-testid="replies-card" aria-label={text('repliesTitle')}>
          <Card className="gap-4 p-(--shifa-card-padding)">
            <div className="flex items-start gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 className="m-0 text-heading-sm leading-heading font-semibold">
                  {text('repliesTitle')}
                </h2>
                <p className="m-0 text-caption leading-body text-text-muted">
                  {text('repliesText')}
                </p>
              </div>
              <Badge tone="warning" icon="warning">
                <span aria-hidden="true">{String(items.length)}</span>
                <span className="sr-only">{text('repliesCount', { count: items.length })}</span>
              </Badge>
            </div>
            <RefusalCallout code={refused} />
            <ul className="m-0 flex list-none flex-col divide-y divide-border-default rounded-control border border-border-default p-0">
              {items.map(row)}
            </ul>
          </Card>
        </section>
      )}
      {opened !== null && (
        <AppointmentDrawer
          key={opened}
          branchId={branchId}
          id={opened}
          zone={timeZone}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
    </>
  );
}
