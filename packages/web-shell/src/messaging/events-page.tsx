// «الرسائل والتذكيرات» at `/settings/messages` (slice A-09-05; drawing `A09Events`, approved
// 2026-12-24; spec A-09 criteria 1, 5, 6): which messages the patients get, each with its switch and
// its wordings, what one patient hears of one appointment, and when nothing leaves. Moved and
// cancelled are always on. Switching one off says first what it drops.
import type { MessagingKey } from '@shifa/i18n';
import {
  Badge,
  Button,
  Callout,
  Card,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Switch,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { PageDenied, PageFailed, PageLoading } from '../clinical/printing/page-parts.tsx';
import { useShell } from '../providers.tsx';
import { useReadOnly } from '../support/support-banner.tsx';
import {
  eventsKey,
  type MessageEvent,
  type MessagingEvents,
  useCommand,
  useMessagingEvents,
} from './data.ts';
import {
  Column,
  Columns,
  MessagingCard,
  MessagingFrame,
  mayOpen,
  Points,
  RefusalCallout,
} from './parts.tsx';
import { useMessagingText } from './text.ts';
import { Timeline } from './timeline.tsx';
import { WordingsDialog } from './wordings-dialog.tsx';

type Item = MessagingEvents['items'][number];

/** Each event's name, and when it goes out. */
export const EVENT_TEXT: Readonly<Record<MessageEvent, readonly [MessagingKey, MessagingKey]>> = {
  booked: ['eventBooked', 'eventBookedWhen'],
  moved: ['eventMoved', 'eventMovedWhen'],
  cancelled: ['eventCancelled', 'eventCancelledWhen'],
  reminder: ['eventReminder', 'eventReminderWhen'],
  reminder_soon: ['eventReminderSoon', 'eventReminderSoonWhen'],
  delay: ['eventDelay', 'eventDelayWhen'],
  delay_cleared: ['eventDelayCleared', 'eventDelayClearedWhen'],
  follow_up: ['eventFollowUp', 'eventFollowUpWhen'],
  installment: ['eventInstallment', 'eventInstallmentWhen'],
};
const AFTER_VISIT: ReadonlySet<MessageEvent> = new Set(['follow_up', 'installment']);

/** Linked, and yet nothing leaves by itself. */
const NOT_SENDING: ReadonlySet<MessagingEvents['whatsapp']> = new Set([
  'paused',
  'awaiting_resume',
  'gateway_down',
  'stopped_by_platform',
]);

/** Why nothing leaves by itself: a title and what follows from it. */
function idleText(state: MessagingEvents['whatsapp']): readonly [MessagingKey, MessagingKey] {
  if (NOT_SENDING.has(state)) return ['eventsNotSendingTitle', 'eventsNotSendingText'];
  // Not in the plan: the owner cannot link one.
  if (state === 'not_included') return ['eventsNotIncludedTitle', 'eventsNotIncludedText'];
  return ['eventsNotLinkedTitle', 'eventsNotLinkedText'];
}

export function EventsPage() {
  const text = useMessagingText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const allowed = mayOpen(session, 'events');
  const read = useMessagingEvents(tenantId, allowed);
  return (
    <MessagingFrame
      tab="events"
      title="eventsTitle"
      description="eventsText"
      offline={text('eventsOfflineText')}
    >
      {allowed && read.data ? (
        <Body tenantId={tenantId} page={read.data} />
      ) : (
        <Column>
          {!allowed ? (
            <PageDenied title={text('eventsDeniedTitle')} text={text('eventsDeniedText')} />
          ) : read.isError ? (
            <PageFailed title={text('eventsFailedTitle')} retry={() => void read.refetch()} />
          ) : (
            <PageLoading />
          )}
        </Column>
      )}
    </MessagingFrame>
  );
}

function Body({ tenantId, page }: { tenantId: string; page: MessagingEvents }) {
  const text = useMessagingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const support = useReadOnly();
  const online = useOnline();
  const command = useCommand();
  const [asking, setAsking] = useState<Item | null>(null);
  const [stopped, setStopped] = useState<MessageEvent | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [editing, setEditing] = useState<MessageEvent | null>(null);
  const locked = support || !online || command.busy;
  const linkedNow = page.whatsapp === 'linked';
  const idle = idleText(page.whatsapp);
  const on = (event: MessageEvent) => page.items.find((i) => i.event === event)?.on === true;

  const reread = () => queryClient.invalidateQueries({ queryKey: eventsKey(tenantId) });

  async function turn(item: Item, to: boolean) {
    setRefused(null);
    setStopped(null);
    const outcome = await command.send(
      (commandId) =>
        shell.api.PUT('/messaging/events/{event}', {
          params: { path: { event: item.event } },
          body: { commandId, on: to, expectVersion: page.version },
        }),
      `${item.event}:${String(to)}:${String(page.version)}`,
    );
    if (outcome.kind === 'ok') {
      setAsking(null);
      queryClient.setQueryData(eventsKey(tenantId), outcome.data);
      if (!to) setStopped(item.event);
      return;
    }
    if (outcome.code === 'busy') return;
    setRefused(outcome.code);
    if (outcome.code === 'stale') {
      setAsking(null);
      await reread();
    }
  }

  const change = (item: Item) => (to: boolean) => {
    if (to || item.waiting === 0) {
      void turn(item, to);
      return;
    }
    setStopped(null);
    setRefused(null);
    setAsking(item);
  };

  const rows = (items: readonly Item[]) =>
    items.map((item) => (
      <EventRow
        key={item.event}
        item={item}
        locked={locked}
        onChange={change(item)}
        onWordings={() => {
          setEditing(item.event);
        }}
      />
    ));
  return (
    <>
      {!linkedNow && (
        <Callout tone="info" title={text(idle[0])}>
          {text(idle[1])}
        </Callout>
      )}
      {stopped !== null && (
        <Callout
          tone="success"
          title={text('eventStoppedTitle', { name: text(EVENT_TEXT[stopped][0]) })}
        >
          {text('eventStoppedText')}
        </Callout>
      )}
      {asking === null && <RefusalCallout code={refused} />}
      <Columns>
        <Card className="gap-0 overflow-hidden p-0 lg:col-span-3">
          <GroupHead label={text('groupAppointments')} />
          <ul className="m-0 list-none p-0">
            {rows(page.items.filter((i) => !AFTER_VISIT.has(i.event)))}
          </ul>
          <GroupHead label={text('groupAfterVisit')} />
          <ul className="m-0 list-none p-0">
            {rows(page.items.filter((i) => AFTER_VISIT.has(i.event)))}
          </ul>
        </Card>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <Timeline
            booked={on('booked')}
            reminder={on('reminder')}
            soon={on('reminder_soon')}
            delay={on('delay')}
          />
          <MessagingCard title={text('quietTitle')}>
            <Points
              items={[
                text('quietHours', { from: page.quiet.from, to: page.quiet.to }),
                text('quietPace'),
              ]}
            />
          </MessagingCard>
        </div>
      </Columns>
      {asking !== null && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !command.busy) setAsking(null);
          }}
        >
          <DialogContent
            title={text('eventOffTitle', { name: text(EVENT_TEXT[asking.event][0]) })}
            description={text('eventOffText', { count: asking.waiting })}
            closeLabel={text('close')}
          >
            <RefusalCallout code={refused} />
            <DialogActions>
              <DialogClose>{text('eventOffKeep')}</DialogClose>
              <Button
                variant="danger"
                loading={command.busy}
                onClick={() => void turn(asking, false)}
              >
                {text('eventOffConfirm')}
              </Button>
            </DialogActions>
          </DialogContent>
        </Dialog>
      )}
      {editing !== null && (
        <WordingsDialog
          tenantId={tenantId}
          event={editing}
          name={text(EVENT_TEXT[editing][0])}
          readOnly={support}
          onSaved={() => void reread()}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

const GroupHead = ({ label }: { label: string }) => (
  <h2 className="m-0 border-b border-border-default bg-bg-surface-raised px-4 py-2 text-caption leading-body font-medium text-text-muted">
    {label}
  </h2>
);

function EventRow({
  item,
  locked,
  onChange,
  onWordings,
}: {
  item: Item;
  locked: boolean;
  onChange: (on: boolean) => void;
  onWordings: () => void;
}) {
  const text = useMessagingText();
  const [nameKey, whenKey] = EVENT_TEXT[item.event];
  const name = text(nameKey);
  return (
    <li
      data-event={item.event}
      className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border-default px-4 py-3 last:border-b-0"
    >
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col">
        <strong className="text-data leading-heading font-semibold">{name}</strong>
        <span className="text-caption leading-body text-text-muted">{text(whenKey)}</span>
      </div>
      <Button
        size="sm"
        variant="ghost"
        startIcon="pencil"
        aria-label={text('eventWordingsOf', { name })}
        onClick={onWordings}
      >
        {text('eventWordings')}
      </Button>
      {item.lockedOn ? (
        <Badge tone="neutral" icon="check">
          {text('eventAlways')}
        </Badge>
      ) : (
        <Switch checked={item.on} disabled={locked} onCheckedChange={onChange}>
          <span className="sr-only">{`${name}: `}</span>
          {text(item.on ? 'eventOn' : 'eventOff')}
        </Switch>
      )}
    </li>
  );
}
