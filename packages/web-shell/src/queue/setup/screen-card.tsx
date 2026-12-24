// A screen's card on «الشاشات» (slice A-05-15; split from the page and given its sound in A-10-04,
// spec A-10 criteria 22, 33, drawing `A10Screens`): its state, how it sounds with one line of help,
// what it shows, when it was seen, its last call and what it did with it, the sounds it holds, the
// device, and «اختبار الصوت». Without the entitlement `queue.voice` nothing of the sound is drawn.
import {
  Badge,
  type BadgeTone,
  Button,
  DescriptionList,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@shifa/ui';
import { wallClock } from '../../appointments/time.ts';
import { fateOf, ScreenSound, soundNow } from '../screen-sound.tsx';
import type { QueueScreen } from './setup-data.ts';
import { DEVICE_WORD, type SetupText, useSetupText } from './text.ts';

const STATUS: Record<QueueScreen['status'], { key: Parameters<SetupText>[0]; tone: BadgeTone }> = {
  online: { key: 'statusOnline', tone: 'success' },
  polling: { key: 'statusPolling', tone: 'info' },
  offline: { key: 'statusOffline', tone: 'warning' },
  unpaired: { key: 'statusUnpaired', tone: 'neutral' },
};

const FATE = {
  heard: 'fateHeard',
  silent: 'fateSilent',
  shown: 'fateShown',
  missed: 'fateMissed',
  unheard: 'fateUnheard',
} as const;

const WAS = {
  on: 'soundWasOn',
  blocked: 'soundWasBlocked',
  downloading: 'soundWasDownloading',
} as const;

export type CardAction = 'edit' | 'test' | 'sound' | 'revoke' | 'pair';

/** What the state means, or what to do about it. */
function helpOf(screen: QueueScreen, zone: string, text: SetupText): string | null {
  const { sound, status, lastSeenAt } = screen;
  switch (soundNow(sound, status)) {
    case 'blocked':
      return text('soundHelpBlocked');
    case 'downloading':
      return text('soundHelpDownloading');
    case 'quiet':
      return text('soundHelpQuiet');
    case 'muted':
      return text('soundHelpMuted');
    case 'show_only':
      return text('soundHelpShowOnly');
    case 'off':
      return text('soundHelpOff');
    case 'unknown': {
      const was = sound.state in WAS ? WAS[sound.state as keyof typeof WAS] : null;
      if (was === null || lastSeenAt === null) return null;
      return text('soundHelpKnown', { time: wallClock(lastSeenAt, zone), state: text(was) });
    }
    case 'on':
      return null;
  }
}

function clipsOf({ sound }: QueueScreen, text: SetupText): string {
  if (sound.state === 'downloading') {
    return sound.packVersion === null
      ? text('clipsPart', { percent: sound.percent ?? 0 })
      : text('clipsOld');
  }
  return text(sound.packVersion === null ? 'clipsNone' : 'clipsWhole');
}

export function ScreenCard({
  screen,
  zone,
  readOnly,
  hasVoice,
  testing,
  onAction,
}: {
  screen: QueueScreen;
  zone: string;
  readOnly: boolean;
  /** The clinic calls by voice, on or off in this branch. */
  hasVoice: boolean;
  /** Its sound is being tested now. */
  testing: boolean;
  onAction: (action: CardAction) => void;
}) {
  const text = useSetupText();
  const status = STATUS[screen.status];
  const { sound, lastCall: call } = screen;
  const shows = (screen.showBy === 'doctor' ? screen.members : screen.rooms)
    .map((item) => item.name)
    .join('، ');
  const device = screen.deviceKind ? text(DEVICE_WORD[screen.deviceKind]) : null;
  const paired = screen.pairedAt ? day(screen.pairedAt, zone) : null;
  const withSound = hasVoice && screen.status !== 'unpaired';
  const fate = withSound ? fateOf(call, sound, Date.now()) : 'unsaid';
  const fateWord = fate === 'none' || fate === 'unsaid' ? '' : ` · ${text(FATE[fate])}`;
  const help = helpOf(screen, zone, text);
  const note = testing ? text(sound.state === 'quiet' ? 'soundTestQuiet' : 'soundTestNote') : null;
  return (
    <section
      data-testid="screen-card"
      aria-label={screen.name}
      className="flex flex-col gap-3 rounded-surface border border-border-default bg-bg-surface p-4"
    >
      <div className="flex items-center gap-2">
        <Icon name="share" />
        <h2 className="m-0 min-w-0 flex-1 truncate text-heading-sm font-semibold">{screen.name}</h2>
        <Badge tone={status.tone}>{text(status.key, { seconds: 15 })}</Badge>
        {!readOnly && (
          <Menu
            onAction={(value) => {
              onAction(value as CardAction);
            }}
          >
            <MenuTrigger
              icon="dots"
              aria-label={text('actions', { name: screen.name })}
              variant="ghost"
              size="sm"
            />
            <MenuContent>
              {screen.status === 'unpaired' && (
                <MenuItem value="pair" icon="check-circle">
                  {text('pairNow')}
                </MenuItem>
              )}
              <MenuItem value="edit" icon="pencil">
                {text('rename')}
              </MenuItem>
              <MenuItem value="edit" icon="users">
                {text('choose')}
              </MenuItem>
              {screen.status !== 'unpaired' && (
                <MenuItem value="test" icon="bell">
                  {text('test')}
                </MenuItem>
              )}
              <MenuSeparator />
              <MenuItem value="revoke" icon="x-circle" danger>
                {text('revoke')}
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </div>
      {withSound && (
        <div className="flex flex-wrap items-center gap-2">
          <ScreenSound sound={sound} status={screen.status} timeZone={zone} testing={testing} />
          {help !== null && <span className="text-caption text-text-muted">{help}</span>}
        </div>
      )}
      <DescriptionList
        aria-label={screen.name}
        sections={[
          {
            id: screen.id,
            rows: [
              {
                id: 'shows',
                label: text('shows'),
                value: screen.showBy === 'room' ? text('showsRooms', { names: shows }) : shows,
              },
              {
                id: 'seen',
                label: text('lastSeen'),
                value:
                  screen.lastSeenAt === null
                    ? text('neverSeen')
                    : screen.status === 'offline'
                      ? text('seenRetrying', {
                          time: wallClock(screen.lastSeenAt, zone),
                          seconds: 15,
                        })
                      : screen.status === 'online'
                        ? text('seenNow')
                        : wallClock(screen.lastSeenAt, zone),
              },
              {
                id: 'call',
                label: text('lastCall'),
                value: call
                  ? `${text('lastCallValue', {
                      number: call.number,
                      label: call.label,
                      time: wallClock(call.at, zone),
                    })}${fateWord}`
                  : text('noCallToday'),
              },
              ...(withSound && sound.state !== 'off'
                ? [{ id: 'clips', label: text('clips'), value: clipsOf(screen, text) }]
                : []),
              {
                id: 'device',
                label: text('device'),
                value:
                  device && paired
                    ? text('deviceValue', { device, date: paired })
                    : text('notPaired'),
              },
            ],
          },
        ]}
      />
      {withSound && !readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            startIcon="volume-loud"
            disabled={screen.status === 'offline' || sound.state === 'off'}
            onClick={() => {
              onAction('sound');
            }}
          >
            {text('soundTest')}
          </Button>
          {note !== null && (
            <span role="status" className="min-w-0 flex-1 text-caption text-text-muted">
              {note}
            </span>
          )}
        </div>
      )}
    </section>
  );
}

/** «28/11» in the branch's zone. */
function day(instant: string, timeZone: string): string {
  return (
    new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
      timeZone,
      day: 'numeric',
      month: 'numeric',
    })
      .format(new Date(instant))
      // The mark between day and month turns them round on a page in Arabic: «12/28» for 28/12.
      .replaceAll('\u200f', '')
  );
}
