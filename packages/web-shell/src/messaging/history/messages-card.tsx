// «الرسائل» in the chart and in the appointment (slice A-09-06; drawing `A09Messages`, approved
// 2026-12-24; spec A-09 criteria 12, 15, 16, 28; gap 5): whether the phone turned the messages on,
// each message with what truly became of it, its text on asking, and from the appointment «أعد
// الإرسال» of what did not go. Who has not written to the clinic is shown the code to scan. A
// support session sees states only: no phone, no text, no code.
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  type IconName,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { DEFAULT_ZONE, useOnline } from '../../appointments/book/use-booking.ts';
import { clockTime } from '../../auth/dates.ts';
import { isSupport } from '../../guard.ts';
import { nationalPhone } from '../../patients/format.ts';
import { useOptIn } from '../data.ts';
import { OptInCardDialog } from '../opt-in-card.tsx';
import { dayDate, isolated, useMessagingText } from '../text.ts';
import { type HistoryOf, type MessageHistory, seesMessages, useMessageHistory } from './data.ts';
import { MessageLine, type Resend } from './message-line.tsx';

const LOOK = {
  on: ['messagesOn', 'success', 'check-circle'],
  never: ['messagesNever', 'neutral', 'minus'],
  stopped: ['messagesStopped', 'warning', 'x-circle'],
} as const satisfies Record<string, readonly [string, BadgeTone, IconName]>;

export interface MessagesCardProps {
  of: HistoryOf;
  phone: string | null;
  /** The appointment as it stands, for «أعد الإرسال»; none in the chart. */
  resend?: Resend | undefined;
  /** An archived or merged chart: nothing is offered. */
  readOnly?: boolean | undefined;
  headingLevel?: 2 | 3 | undefined;
  zone?: string | undefined;
}

export function MessagesCard(props: MessagesCardProps) {
  const session = useSignedIn();
  // Another chart or appointment starts closed: no text of the last one stays open.
  return seesMessages(session) ? (
    <Shown key={`${props.of.kind} ${props.of.id}`} {...props} />
  ) : null;
}

function Shown({
  of,
  phone,
  resend,
  readOnly = false,
  headingLevel = 2,
  zone = DEFAULT_ZONE,
}: MessagesCardProps) {
  const text = useMessagingText();
  const session = useSignedIn();
  const support = isSupport(session);
  const online = useOnline();
  const tenantId = session?.tenantId ?? '';
  const read = useMessageHistory(tenantId, of, true);
  const optIn = read.data?.pages[0]?.optIn;
  const items = read.data?.pages.flatMap((p) => p.items) ?? [];
  const Heading = `h${String(headingLevel)}` as 'h2' | 'h3';
  const may = !support && !readOnly;
  return (
    <section aria-label={text('messagesTitle')} data-testid="messages-card">
      <Card className="gap-4 p-(--shifa-card-padding)">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Heading className="m-0 text-heading-sm leading-heading font-semibold">
              {text('messagesTitle')}
            </Heading>
            {phone !== null && !support && (
              <p className="m-0 text-caption leading-body text-text-muted">
                {text('messagesTo', { phone: isolated(nationalPhone(phone)) })}
              </p>
            )}
          </div>
          {optIn && (
            <Badge tone={LOOK[optIn.state][1]} icon={LOOK[optIn.state][2]}>
              {text(LOOK[optIn.state][0])}
            </Badge>
          )}
        </div>
        {optIn ? (
          <>
            {!online && (
              <p className="m-0 text-caption leading-body text-text-muted">
                {text('messagesOffline', { time: clockTime(read.dataUpdatedAt) })}
              </p>
            )}
            <OptInWords optIn={optIn} />
            {may && <Phone optIn={optIn} online={online} />}
            {may && optIn.state !== 'on' && <ShowCode tenantId={tenantId} />}
            {items.length === 0 ? (
              <p className="m-0 text-caption leading-body text-text-muted">
                {text('messagesNone')}
              </p>
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y divide-border-default p-0">
                {items.map((m) => (
                  <MessageLine
                    key={m.id}
                    m={m}
                    optIn={optIn.state}
                    items={items}
                    tenantId={tenantId}
                    zone={zone}
                    resend={may ? resend : undefined}
                    mayRead={!support}
                  />
                ))}
              </ul>
            )}
            {read.hasNextPage && (
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                loading={read.isFetchingNextPage}
                disabled={!online}
                onClick={() => void read.fetchNextPage()}
              >
                {text('messagesMore')}
              </Button>
            )}
          </>
        ) : read.isError ? (
          <div className="flex flex-col items-start gap-3">
            <p className="m-0 text-data leading-body">{text('messagesFailed')}</p>
            <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          </div>
        ) : (
          <SkeletonGroup label={text('messagesTitle')}>
            <SkeletonText lines={4} />
          </SkeletonGroup>
        )}
      </Card>
    </section>
  );
}

type OptIn = MessageHistory['optIn'];

function OptInWords({ optIn }: { optIn: OptIn }) {
  const text = useMessagingText();
  const date = optIn.since === null ? null : dayDate(Date.parse(optIn.since));
  const words =
    optIn.state === 'never'
      ? text('messagesNeverText')
      : optIn.state === 'stopped'
        ? date === null
          ? text('messagesStoppedPlain')
          : text('messagesStoppedText', { date })
        : date === null
          ? text('messagesOnTextPlain')
          : text('messagesOnText', { date });
  return (
    <div className="flex flex-col gap-1 text-data leading-body">
      <p className="m-0">{words}</p>
      {optIn.charts > 1 && (
        <p className="m-0 text-text-muted">{text('messagesFamily', { count: optIn.charts })}</p>
      )}
    </div>
  );
}

/** «موثّق 23/12/2026», or the way to prove it for who may. */
function Phone({ optIn, online }: { optIn: OptIn; online: boolean }) {
  const text = useMessagingText();
  const session = useSignedIn();
  if (optIn.phoneVerifiedAt !== null) {
    return (
      <Badge tone="success" icon="check-circle" className="self-start">
        {text('messagesVerified', { date: dayDate(Date.parse(optIn.phoneVerifiedAt)) })}
      </Badge>
    );
  }
  if (!online || session?.permissions.includes('patients.phone.verify') !== true) return null;
  return (
    <Link
      to="/patients/verify-phone"
      className="self-start text-data leading-body text-brand-primary underline"
    >
      {text('messagesVerify')}
    </Link>
  );
}

function ShowCode({ tenantId }: { tenantId: string }) {
  const text = useMessagingText();
  const [shown, setShown] = useState(false);
  const { data: invite } = useOptIn(tenantId, true);
  if (invite === null) {
    return <p className="m-0 text-caption leading-body text-text-muted">{text('messagesNoQr')}</p>;
  }
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        startIcon="eye"
        className="self-start"
        disabled={invite === undefined}
        onClick={() => {
          setShown(true);
        }}
      >
        {text('messagesShowQr')}
      </Button>
      {shown && invite && (
        <OptInCardDialog
          invite={invite}
          onClose={() => {
            setShown(false);
          }}
        />
      )}
    </>
  );
}
