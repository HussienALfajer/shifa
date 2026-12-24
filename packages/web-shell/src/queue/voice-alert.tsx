// The alerts above the cards of «الدور اليوم» (slice A-10-04; spec A-10 criteria 32, 41; drawing
// `A10Board` states `unheard`, `blocked`, `muted`): a call nobody confirmed, with its cause, its
// remedy and one button, and the branch's mute with «أعد الصوت الآن». They stay in sight while the
// board scrolls. Several unheard calls share one alert: the newest is said whole. The notice on the
// doctor's own card (`callNoticeText`) says the same in fewer words.
import { Button, cn, Icon } from '@shifa/ui';
import type { ReactNode } from 'react';
import { wallClock } from '../appointments/time.ts';
import type { QueueCard, QueueToday } from './data.ts';
import { type Fault, faultOf, type Unheard, unheardOf } from './heard.ts';
import type { QueueText } from './text.ts';

/** «العيادة 3», or the doctor's name without a room. */
const placeOf = (card: QueueCard) => card.room?.name ?? card.doctor.name;
const nameOf = (fault: Fault, text: QueueText) => fault.name ?? text('localScreen');

/** «حتى 10:55»; a silence that ends at midnight lasts «حتى نهاية اليوم». */
export function untilWords(until: string, timeZone: string, text: QueueText): string {
  const time = wallClock(until, timeZone);
  return time === '00:00' ? text('untilDayEnd') : text('untilTime', { time });
}

/** The cause and the remedy on the card itself. */
export function callNoticeText(unheard: Unheard, day: QueueToday, text: QueueText): string {
  const fault = faultOf(day, unheard.cause);
  const why =
    unheard.cause === 'offline'
      ? fault
        ? text('unheardCardOffline', { screen: nameOf(fault, text) })
        : text('unheardCardOfflineAny')
      : unheard.cause === 'blocked'
        ? fault
          ? text('unheardCardBlocked', { screen: nameOf(fault, text) })
          : text('unheardCardBlockedAny')
        : fault
          ? text('unheardCardNoAnswerOf', { screen: nameOf(fault, text) })
          : text('unheardCardNoAnswer');
  if (!unheard.again) return why;
  return `${text('unheardAgain', { time: wallClock(unheard.at, day.timeZone) })} ${why}`;
}

/** Whether opening the reception's window would speak now: its switch, and it is not open yet. */
const windowHelps = (day: QueueToday, canOpenWindow: boolean) =>
  canOpenWindow && day.voice.window?.speaks === true;

function alertText(unheard: Unheard, day: QueueToday, canOpenWindow: boolean, text: QueueText) {
  const { cause } = unheard;
  const fault = faultOf(day, cause);
  const time = fault?.since ? wallClock(fault.since, day.timeZone) : null;
  if (cause === 'blocked') {
    return fault && time !== null
      ? text('unheardBlocked', { screen: nameOf(fault, text), time })
      : text('unheardBlockedAny');
  }
  if (cause !== 'offline') {
    return fault
      ? text('unheardNoAnswerOf', { screen: nameOf(fault, text) })
      : text('unheardNoAnswer');
  }
  const why =
    fault && time !== null
      ? text('unheardOffline', { screen: nameOf(fault, text), time })
      : text('unheardOfflineAny');
  return `${why} ${text(windowHelps(day, canOpenWindow) ? 'unheardOpenWindow' : 'unheardSelf')}`;
}

function Bar({
  calm = false,
  title,
  body,
  action,
  testId,
}: {
  calm?: boolean;
  title: string;
  body: string;
  action: ReactNode;
  testId: string;
}) {
  return (
    <section
      role={calm ? 'status' : 'alert'}
      data-testid={testId}
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-control border px-4 py-3 text-data text-text-default shadow-raised',
        calm
          ? 'border-status-neutral-border bg-status-neutral-bg'
          : 'border-status-warning-border bg-status-warning-bg',
      )}
    >
      <Icon
        name="volume-cross"
        size="md"
        className={calm ? 'text-status-neutral-fg' : 'text-status-warning-fg'}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <strong className="text-body font-semibold">{title}</strong>
        <span>{body}</span>
      </div>
      {action && <div className="flex max-md:w-full">{action}</div>}
    </section>
  );
}

export function VoiceAlerts({
  day,
  now,
  text,
  canOpenWindow,
  isBusy,
  onRecall,
  onOpenWindow,
  onUnmute,
  unmuting,
}: {
  day: QueueToday;
  now: number;
  text: QueueText;
  canOpenWindow: boolean;
  isBusy: (queueId: string) => boolean;
  onRecall: (card: QueueCard) => void;
  onOpenWindow: () => void;
  /** Undefined for who may not mute the branch. */
  onUnmute: (() => void) | undefined;
  unmuting: boolean;
}) {
  const zone = day.timeZone;
  const calls = day.cards
    .flatMap((card) => {
      const unheard = unheardOf(card, now);
      return unheard ? [{ card, unheard }] : [];
    })
    .sort((a, b) => Date.parse(b.unheard.at) - Date.parse(a.unheard.at));
  const [newest, ...others] = calls;
  const { mutedUntil, mutedByName } = day.voice;
  const muted = mutedUntil !== null && Date.parse(mutedUntil) > now ? mutedUntil : null;
  if (!newest && muted === null) return null;

  let unheardBar: ReactNode = null;
  if (newest) {
    const { card, unheard } = newest;
    const words = [
      alertText(unheard, day, canOpenWindow, text),
      ...(unheard.again ? [text('unheardAgain', { time: wallClock(unheard.at, zone) })] : []),
      ...(others.length > 0
        ? [
            text('unheardAlso', {
              calls: others
                .map((o) =>
                  text('unheardAlsoCall', { number: o.unheard.number, label: placeOf(o.card) }),
                )
                .join('، '),
            }),
          ]
        : []),
    ];
    const openFirst = unheard.cause === 'offline' && windowHelps(day, canOpenWindow);
    unheardBar = (
      <Bar
        testId="queue-unheard"
        title={text('unheardTitle', { number: unheard.number, label: placeOf(card) })}
        body={words.join(' ')}
        action={
          openFirst ? (
            <Button variant="primary" startIcon="share" onClick={onOpenWindow}>
              {text('windowOpenButton')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              startIcon="bell"
              loading={isBusy(card.queueId)}
              onClick={() => {
                onRecall(card);
              }}
            >
              {text('recallNumber', { number: unheard.number })}
            </Button>
          )
        }
      />
    );
  }
  return (
    <div className="sticky top-2 z-2 flex flex-col gap-2">
      {unheardBar}
      {muted !== null && (
        <Bar
          calm
          testId="queue-muted"
          title={text('mutedTitle', { until: untilWords(muted, zone, text) })}
          body={`${mutedByName === null ? '' : `${text('mutedBy', { name: mutedByName })} `}${text('mutedBody')}`}
          action={
            onUnmute && (
              <Button variant="secondary" loading={unmuting} onClick={onUnmute}>
                {text('unmute')}
              </Button>
            )
          }
        />
      )}
    </div>
  );
}
