// How the clinic's WhatsApp stands (slice A-09-05; drawing `A09WhatsApp`, states `linked` … `stopped`;
// spec A-09 criteria 14, 19, 46, 49): one look per state, its figures, what the owner may do now (the
// answer's `allowed`), and how many patients turned reminders on.
import type { MessagingKey } from '@shifa/i18n';
import {
  Badge,
  type BadgeTone,
  Button,
  Callout,
  type CalloutTone,
  Icon,
  type IconName,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { dayDate } from '../auth/dates.ts';
import type { WhatsAppState } from './data.ts';
import { Figures, MessagingCard } from './parts.tsx';
import { isolated, type MessagingText, momentOf, seenOf, useMessagingText } from './text.ts';

/** WhatsApp unlinks a device whose phone was away this long. */
const PHONE_AWAY_DAYS = 14;

interface Look {
  title: string;
  badge: MessagingKey;
  tone: Extract<BadgeTone, 'success' | 'warning' | 'danger'>;
  icon: IconName;
  call?: { tone: CalloutTone; icon: IconName; title: string; text: string };
}

function lookOf(text: MessagingText, s: WhatsAppState, justLinked: boolean): Look {
  const cause = s.cause;
  const when = cause === null ? '' : momentOf(text, cause.at);
  const call = (
    tone: CalloutTone,
    icon: IconName,
    title: string,
    more: string,
  ): Pick<Look, 'call'> => ({
    call: { tone, icon, title, text: more },
  });
  switch (s.state) {
    case 'unlinked_by_phone':
      return {
        title: text('stateUnlinked'),
        badge: 'stateUnlinkedBadge',
        tone: 'danger',
        icon: 'x-circle',
        ...call('danger', 'warning', text('stateUnlinkedTitle'), text('stateUnlinkedText')),
      };
    case 'paused':
      return {
        title: text('statePaused'),
        badge: 'statePausedBadge',
        tone: 'warning',
        icon: 'warning',
        ...call(
          'warning',
          'warning',
          text('statePausedTitle', { when }),
          text('statePausedText', {
            until: s.pausedUntil === null ? '' : momentOf(text, s.pausedUntil),
          }),
        ),
      };
    case 'awaiting_resume':
      return {
        title: text('stateAwaiting'),
        badge: 'stateAwaitingBadge',
        tone: 'warning',
        icon: 'clock',
        ...call('warning', 'clock', text('stateAwaitingTitle'), text('stateAwaitingText')),
      };
    case 'gateway_down':
      return {
        title: text('stateDown'),
        badge: 'stateDownBadge',
        tone: 'warning',
        icon: 'warning',
        ...call('warning', 'warning', text('stateDownTitle'), text('stateDownText')),
      };
    case 'stopped_by_platform':
      return {
        title: text('stateStopped'),
        badge: 'stateStoppedBadge',
        tone: 'danger',
        icon: 'x-circle',
        ...call(
          'danger',
          'warning',
          cause?.note
            ? text('stateStoppedTitle', { reason: cause.note })
            : text('stateStoppedPlain'),
          text(cause?.kind === 'platform_all' ? 'stateStoppedAllText' : 'stateStoppedText', {
            when,
          }),
        ),
      };
    case 'linked':
    case 'linking':
    case 'scanning':
    case 'not_linked':
    case 'not_included':
      if (s.unseenDays !== null) {
        const left = Math.max(0, PHONE_AWAY_DAYS - s.unseenDays);
        return {
          title: text('stateUnseen', { days: s.unseenDays }),
          badge: 'stateUnseenBadge',
          tone: 'warning',
          icon: 'warning',
          ...call(
            'warning',
            'warning',
            text('stateUnseenTitle', { left }),
            text('stateUnseenText'),
          ),
        };
      }
      return {
        title: text(justLinked ? 'stateJustLinked' : 'stateLinked'),
        badge: 'stateLinkedBadge',
        tone: 'success',
        icon: 'check-circle',
        ...(justLinked
          ? call(
              'success',
              'check-circle',
              text('stateJustLinkedTitle'),
              text('stateJustLinkedText'),
            )
          : {}),
      };
  }
}

function numberLine(text: MessagingText, s: WhatsAppState): ReactNode {
  const date = s.linkedAt === null ? null : dayDate(Date.parse(s.linkedAt));
  const linked =
    date === null
      ? null
      : s.linkedBy === null
        ? text('stateLinkedOn', { date })
        : text('stateLinkedOnBy', { date, name: s.linkedBy });
  const phone = s.phoneMasked === null ? null : `${text('stateNumber')} ${isolated(s.phoneMasked)}`;
  return [phone, linked].filter((part) => part !== null).join(' · ');
}

export function StateCard({
  state,
  justLinked,
  locked,
  onLink,
  onResume,
  onTry,
  onOther,
  onUnlink,
  children,
}: {
  state: WhatsAppState;
  /** Linked while this page was open. */
  justLinked: boolean;
  /** Offline: nothing may be asked. */
  locked: boolean;
  onLink: () => void;
  onResume: () => void;
  onTry: () => void;
  onOther: () => void;
  onUnlink: () => void;
  children?: ReactNode;
}) {
  const text = useMessagingText();
  const look = lookOf(text, state, justLinked);
  const may = new Set(state.allowed);
  const waits = state.state === 'paused';
  return (
    <MessagingCard
      title={look.title}
      text={numberLine(text, state)}
      badge={
        <span data-testid="whatsapp-state" data-state={state.state}>
          <Badge tone={look.tone} icon={look.icon}>
            {text(look.badge)}
          </Badge>
        </span>
      }
    >
      {look.call && (
        <Callout tone={look.call.tone} icon={look.call.icon} title={look.call.title}>
          {look.call.text}
        </Callout>
      )}
      <Figures
        items={[
          {
            key: 'seen',
            value: seenOf(text, state.lastSeenAt, state.state === 'unlinked_by_phone'),
            label: text('statSeen'),
          },
          { key: 'sent', value: String(state.sentToday), label: text('statSent') },
          // The hour's room is the number's own; while nothing may be sent there is none.
          {
            key: 'room',
            value: String(state.state === 'linked' ? state.roomThisHour : 0),
            label: text('statRoom'),
          },
          { key: 'waiting', value: String(state.waiting), label: text('statWaiting') },
        ]}
      />
      {(may.size > 0 || waits) && (
        <div className="flex flex-wrap items-center gap-3">
          {may.has('link') && (
            <Button variant="primary" startIcon="phone" disabled={locked} onClick={onLink}>
              {text('stateLinkAgain')}
            </Button>
          )}
          {(may.has('resume') || (waits && may.size > 0)) && (
            <Button
              variant="primary"
              startIcon={waits ? 'clock' : 'check'}
              disabled={locked || waits}
              onClick={onResume}
            >
              {text('stateResume')}
            </Button>
          )}
          {may.has('test') && (
            <Button variant="secondary" startIcon="share" disabled={locked} onClick={onTry}>
              {text('tryOpen')}
            </Button>
          )}
          <span className="hidden flex-1 md:block" />
          {may.has('link_other') && (
            <Button variant="ghost" disabled={locked} onClick={onOther}>
              {text('otherOpen')}
            </Button>
          )}
          {may.has('unlink') && (
            <Button variant="ghost" startIcon="x-circle" disabled={locked} onClick={onUnlink}>
              {text('unlinkOpen')}
            </Button>
          )}
        </div>
      )}
      {children}
    </MessagingCard>
  );
}

/** Who turned reminders on (improvement 2; criterion 49). */
export function OptInsCard({ state, poster }: { state: WhatsAppState; poster: boolean }) {
  const text = useMessagingText();
  const { count, ofActivePatients: total, lastWeek } = state.optIns;
  const share = total === 0 ? 0 : Math.min(100, Math.round((count / total) * 100));
  return (
    <MessagingCard
      title={text('optTitle')}
      text={text('optText')}
      badge={
        poster ? (
          <Link to="/settings/whatsapp/poster" className={buttonLinkClass('secondary')}>
            <Icon name="printer" />
            {text('posterTitle')}
          </Link>
        ) : undefined
      }
    >
      <p className="m-0 flex flex-wrap items-baseline gap-2" data-testid="opt-ins">
        <strong className="text-heading-sm leading-heading font-semibold tabular-nums">
          {String(count)}
        </strong>
        <span className="text-caption leading-body text-text-muted">
          {text('optOf', { total })}
        </span>
      </p>
      <div
        role="img"
        aria-label={text('optBar', { count, total })}
        className="h-2 overflow-hidden rounded-pill bg-bg-surface-raised"
      >
        <span
          className="block h-full rounded-pill bg-brand-primary"
          style={{ width: `${String(share)}%` }}
        />
      </div>
      <p className="m-0 text-caption leading-body text-text-muted">
        {text(count === 0 ? 'optNone' : 'optWeek', { count: lastWeek })}
      </p>
    </MessagingCard>
  );
}
