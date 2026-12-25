// «من يُبلَّغ» in the delay's dialog (slice A-09-06; `A09Delay`, states `ask`, `names`, `late`, `second`,
// `evOff`, `waDown`): how many hear of it by themselves, by a member's hand and only by a call, their
// names when asked for, and the message word for word.
import {
  Badge,
  type BadgeTone,
  Button,
  Callout,
  type IconName,
  MessageBubble,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useState } from 'react';
import { wallClock } from '../appointments/time.ts';
import type { AudienceRead, DelayAudience } from './delay-data.ts';
import { type MessagingText, useMessagingText } from './text.ts';

const WAY = {
  automatic: ['delayBadgeAutomatic', 'info', 'share'],
  manual: ['delayBadgeManual', 'neutral', 'user'],
  call: ['delayBadgeCall', 'warning', 'phone'],
} as const satisfies Record<string, [Parameters<MessagingText>[0], BadgeTone, IconName]>;

/** Linked, or never linked: nothing has stopped. */
const RUNNING: readonly DelayAudience['whatsapp'][] = [
  'linked',
  'not_included',
  'not_linked',
  'scanning',
  'linking',
];

/** The names shown before «و7 آخرون». */
const SHOWN = 8;

function Late({ said, timeZone }: { said: DelayAudience; timeZone: string }) {
  const text = useMessagingText();
  if (said.call === 0) return null;
  const only = said.call === 1 ? said.people.find((p) => p.way === 'call') : undefined;
  return only?.name ? (
    <Callout
      tone="warning"
      icon="phone"
      title={text('delayLateOne', {
        name: only.name,
        time: wallClock(only.startsAt, timeZone),
      })}
    >
      {text('delayLateOneText')}
    </Callout>
  ) : (
    <Callout tone="warning" icon="phone" title={text('delayLateMany', { count: said.call })}>
      {text('delayLateManyText')}
    </Callout>
  );
}

export function DelayAudienceBox({
  audience,
  again,
  timeZone,
}: {
  audience: AudienceRead;
  /** People were told of an earlier delay of this shift. */
  again: boolean;
  timeZone: string;
}) {
  const text = useMessagingText();
  const [names, setNames] = useState(false);
  const [message, setMessage] = useState(false);
  const said = audience.data;
  if (audience.isError) return <Callout tone="warning">{text('delayWhoFailed')}</Callout>;
  if (said === undefined) {
    return (
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={3} />
      </SkeletonGroup>
    );
  }
  if (!said.eventOn) {
    return (
      <Callout tone="info" title={text('delayOffTitle')}>
        {text('delayOffText')}
      </Callout>
    );
  }
  if (said.total === 0) {
    return <p className="m-0 text-data leading-body text-text-muted">{text('delayWhoNone')}</p>;
  }
  const figures = [
    [said.automatic, text('delayWayAutomatic')],
    [said.manual, text('delayWayManual')],
    [said.call, text('delayWayCall')],
  ] as const;
  const shown = said.people.slice(0, SHOWN);
  return (
    <section
      aria-label={text('delayWho', { count: said.total })}
      aria-busy={audience.isPlaceholderData}
      data-testid="delay-audience"
      className="flex flex-col gap-3"
    >
      {(again || said.alreadyTold > 0) && (
        <Callout tone="info" title={text('delayAgainTitle')}>
          {text('delayAgainText')}
        </Callout>
      )}
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="m-0 text-data leading-body font-semibold">
            {text('delayWho', { count: said.total })}
          </h3>
          <p className="m-0 text-caption leading-body text-text-muted">{text('delayWhoText')}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={names}
          onClick={() => {
            setNames((on) => !on);
          }}
        >
          {text(names ? 'delayHideNames' : 'delayShowNames')}
        </Button>
      </div>
      <dl className="m-0 grid grid-cols-3 divide-x divide-border-default rounded-control border border-border-default rtl:divide-x-reverse">
        {figures.map(([count, words]) => (
          <div key={words} className="flex min-w-0 flex-col-reverse justify-end gap-1 px-4 py-3">
            <dt className="text-caption leading-body text-text-muted">{words}</dt>
            <dd className="m-0 text-heading-sm leading-heading font-semibold tabular-nums">
              {String(count)}
            </dd>
          </div>
        ))}
      </dl>
      <Late said={said} timeZone={timeZone} />
      {names && (
        <ul className="m-0 flex list-none flex-col divide-y divide-border-default rounded-control border border-border-default p-0">
          {shown.map((person) => {
            const [word, tone, icon] = WAY[person.way];
            return (
              <li key={person.appointmentId} className="flex items-center gap-3 px-4 py-2">
                <span className="flex min-w-0 flex-1 flex-col text-data leading-body">
                  <span className="break-words">{person.name ?? text('nameHidden')}</span>
                  <span className="text-caption text-text-muted tabular-nums">
                    {wallClock(person.startsAt, timeZone)}
                  </span>
                </span>
                <Badge tone={tone} icon={icon}>
                  {text(word)}
                </Badge>
              </li>
            );
          })}
          {said.total > shown.length && (
            <li className="px-4 py-2 text-caption leading-body text-text-muted">
              {text('delayOthers', { count: said.total - shown.length })}
            </li>
          )}
        </ul>
      )}
      {said.text !== null && (
        <div className="flex flex-col items-start gap-2">
          <Button
            variant="ghost"
            size="sm"
            startIcon="eye"
            aria-expanded={message}
            onClick={() => {
              setMessage((on) => !on);
            }}
          >
            {text(message ? 'delayHideMessage' : 'delayShowMessage')}
          </Button>
          {message && (
            <MessageBubble
              className="self-stretch"
              text={said.text}
              note={text('delayMessageNote')}
            />
          )}
        </div>
      )}
      {!RUNNING.includes(said.whatsapp) && (
        <Callout tone="warning" title={text('delayDownTitle')}>
          {text('delayDownText')}
        </Callout>
      )}
    </section>
  );
}
