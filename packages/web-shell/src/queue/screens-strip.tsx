// «الشاشات» under the cards of «الدور اليوم» (slice A-05-11; G12, I9; with sound since A-10-04,
// spec A-10 criteria 22, 33, 41, drawing `A10Board`): a cell for each waiting-room screen of the
// branch with its connection, its sound and what it did with its last call, amber where somebody has
// something to do, and the reception's own window last. «اختبار الصوت» plays the chime and «الرقم
// واحد» there (`queue.manage` over the whole board); where the branch has no voice, and for a doctor
// held to their own queue, «اختبار الشاشة» only shows «اختبار». «اكتم الصوت» silences them all.
import type { SoundReport } from '@shifa/contracts';
import { Badge, type BadgeTone, Button, cn, Icon } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useSignedIn } from '../account/data.ts';
import { wallClock } from '../appointments/time.ts';
import { useVoiceText } from '../voice/text.ts';
import { openLocalScreen, postLocalScreenTest } from '../waiting/local-screen.tsx';
import { QUEUE_LIMITS, type QueueScreen, type QueueToday } from './data.ts';
import type { Mute } from './mute.tsx';
import {
  fateOf,
  lastCallWords,
  ScreenSound,
  soundNow,
  soundTestToast,
  useTesting,
} from './screen-sound.tsx';
import type { Board } from './use-board.ts';

const TONE: Record<QueueScreen['status'], BadgeTone> = {
  online: 'success',
  polling: 'info',
  offline: 'warning',
};
/** The reception's window, where a screen's id is asked for. */
const WINDOW = 'window';
const LINK = 'font-medium text-brand-primary';

function Cell({
  name,
  warn = false,
  test,
  chips,
  meta,
  children,
}: {
  name: string;
  warn?: boolean;
  test?: ReactNode;
  chips: ReactNode;
  meta: readonly (string | null)[];
  children?: ReactNode;
}) {
  const words = meta.filter((m) => m !== null);
  return (
    <li
      aria-label={name}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-input border px-4 py-3',
        warn
          ? 'border-status-warning-border bg-status-warning-bg'
          : 'border-transparent bg-bg-surface-raised',
      )}
    >
      <div className="flex min-h-(--shifa-size-control-sm) items-center gap-2">
        <span className="min-w-0 flex-1 font-semibold">{name}</span>
        {test}
      </div>
      <div className="flex flex-wrap items-center gap-2">{chips}</div>
      {words.length > 0 && <span className="text-caption">{words.join(' · ')}</span>}
      {children}
    </li>
  );
}

export interface ScreensStripProps {
  day: QueueToday;
  now: number;
  branchId: string;
  board: Board;
  /** Without `queue.manage`: no button at all. */
  readOnly: boolean;
  /** The clinic calls by voice (on or off in this branch); without it no sound is shown. */
  hasVoice: boolean;
  /** Undefined for who may not silence or sound the whole branch. */
  mute: Mute | undefined;
  /** This device's own window is open. */
  windowOpen: boolean;
  /** What that window said last of its sound. */
  windowSaid: SoundReport | null;
  /** This device has a connection. */
  online: boolean;
}

export function ScreensStrip({
  day,
  now,
  branchId,
  board,
  readOnly,
  hasVoice,
  mute,
  windowOpen,
  windowSaid,
  online,
}: ScreensStripProps) {
  const { text, writes, toast } = board;
  const voiceText = useVoiceText();
  const setsVoice = useSignedIn()?.permissions.includes('queue.setup.manage') === true;
  const testing = useTesting();
  const { screens, timeZone: zone, voice } = day;
  const speaking = voice.enabled && online;
  const withSound = speaking && mute !== undefined;
  const muted = voice.mutedUntil !== null && Date.parse(voice.mutedUntil) > now;
  const quiet = [voice.windowSound, ...screens.map((s) => s.sound)].some(
    (s) => s.state === 'quiet',
  );
  const windowName = text('localScreen');
  // Without a connection the window speaks whatever its switch says (criterion 19), and only the
  // window itself knows whether it can.
  const windowSound: QueueToday['voice']['windowSound'] =
    online || voice.window === null
      ? voice.windowSound
      : {
          ...voice.windowSound,
          state: windowSaid?.state ?? 'unknown',
          percent: windowSaid?.percent ?? null,
          silentSince: null,
        };
  const windowBlocked = windowOpen && voice.enabled && windowSound.state === 'blocked';
  // It hears a test over the browser's own channel, with a connection or without.
  const windowTest = voice.enabled && mute !== undefined;

  const test = async (s: QueueScreen) => {
    const result = await writes.testScreen(s.id, withSound);
    if (result.kind === 'ok' && !withSound) {
      toast.show({ title: text('screenTestSent', { name: s.name }) });
      return;
    }
    if (result.kind === 'ok') testing.start(s.id);
    // Refused: the screen or its sound is not what the strip says.
    else if (result.kind === 'refused') void board.refetch();
    const said = soundTestToast(text, s.name, result);
    if (said) toast.show(said);
    else board.refused('', result);
  };
  const testButton = (name: string, aloud: boolean, onClick: () => void) => (
    <Button
      variant="ghost"
      size="sm"
      aria-label={text(aloud ? 'soundTestFor' : 'screenTestFor', { name })}
      onClick={onClick}
    >
      {text(aloud ? 'soundTest' : 'screenTest')}
    </Button>
  );

  /** What stands before the last call: the one thing to know, or to do. */
  const noteOf = (s: QueueScreen): string | null => {
    if (testing.id === s.id) return text('soundTestingSays');
    if (!hasVoice || !voice.enabled) return null;
    switch (soundNow(s.sound, s.status)) {
      case 'blocked':
        return text('screenPress');
      case 'downloading':
        return text('screenPartial');
      case 'quiet':
        return text('screenQuiet');
      case 'muted':
        return voice.mutedByName ? text('screenMutedBy', { name: voice.mutedByName }) : null;
      case 'on':
      case 'off':
      case 'show_only':
      case 'unknown':
        return s.status !== 'offline' && s.sound.silentSince !== null
          ? text('screenSilent', { time: wallClock(s.sound.silentSince, zone) })
          : null;
    }
  };

  const screenCell = (s: QueueScreen) => {
    const offline = s.status === 'offline' || !online;
    // Where nobody speaks there is nothing to confirm.
    const fate =
      s.lastCall !== null && !voice.enabled ? 'unsaid' : fateOf(s.lastCall, s.sound, now);
    const replaced = offline && windowOpen && voice.enabled && windowSound.state === 'on';
    return (
      <Cell
        key={s.id}
        name={s.name}
        warn={
          offline ||
          (voice.enabled && (s.sound.state === 'blocked' || s.sound.silentSince !== null))
        }
        test={!readOnly && !offline && testButton(s.name, withSound, () => void test(s))}
        chips={
          <>
            <Badge tone={offline ? TONE.offline : TONE[s.status]}>
              {offline
                ? text('screenOffline')
                : s.status === 'online'
                  ? text('screenOnline')
                  : text('screenPolling', { seconds: QUEUE_LIMITS.pollSeconds })}
            </Badge>
            {hasVoice && (
              <ScreenSound
                sound={s.sound}
                status={offline ? 'offline' : s.status}
                timeZone={zone}
                testing={testing.id === s.id}
              />
            )}
          </>
        }
        meta={
          online
            ? [
                offline && s.lastSeenAt
                  ? text('screenSeen', { time: wallClock(s.lastSeenAt, zone) })
                  : null,
                replaced ? text('screenReplaced') : noteOf(s),
                lastCallWords(s.lastCall, fate, zone, text),
              ]
            : [text('screenNoNetwork'), replaced ? text('screenReplaced') : null]
        }
      />
    );
  };

  // The window reports to the server: open on another device when it is not on this one.
  const elsewhere =
    !windowOpen && !['unknown', 'off', 'show_only'].includes(voice.windowSound.state);
  // Since when it ought to have spoken and did not (criterion 40), while it is open somewhere.
  const windowSilent =
    voice.enabled && (windowOpen || elsewhere) && !windowBlocked ? windowSound.silentSince : null;
  const windowCell = (
    <Cell
      key={WINDOW}
      name={windowName}
      warn={windowBlocked || windowSilent !== null}
      test={
        !readOnly &&
        windowOpen &&
        testButton(windowName, windowTest, () => {
          // The server refuses a TV's test while muted; here nobody else would say it.
          const said =
            windowTest && muted
              ? soundTestToast(text, windowName, { kind: 'refused', code: 'muted' })
              : {
                  title: text(windowTest ? 'soundTestSent' : 'screenTestSent', {
                    name: windowName,
                  }),
                };
          if (said) toast.show(said);
          if (windowTest && muted) return;
          postLocalScreenTest(branchId, windowTest);
          if (windowTest) testing.start(WINDOW);
        })
      }
      chips={
        <>
          <Badge tone={windowOpen || elsewhere ? 'success' : 'neutral'}>
            {text(
              windowOpen && !online
                ? 'windowOffline'
                : windowOpen || elsewhere
                  ? 'localOpen'
                  : 'localClosed',
            )}
          </Badge>
          {hasVoice &&
            (windowOpen || elsewhere ? (
              <ScreenSound
                sound={windowSound}
                status="online"
                timeZone={zone}
                testing={testing.id === WINDOW}
              />
            ) : (
              <ScreenSound
                sound={{ ...voice.windowSound, state: 'unknown' }}
                status="online"
                timeZone={zone}
                label={text('soundNone')}
              />
            ))}
        </>
      }
      meta={[
        windowOpen && !online && windowSound.state === 'on'
          ? text('windowOfflineBody')
          : windowOpen
            ? text('windowHere')
            : elsewhere
              ? text('windowElsewhere')
              : null,
        windowBlocked ? text('screenPress') : null,
        windowSilent !== null
          ? text('screenSilent', { time: wallClock(windowSilent, zone) })
          : null,
      ]}
    >
      {!readOnly && !windowOpen && (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              openLocalScreen(branchId);
            }}
          >
            {text('localOpenButton')}
          </Button>
        </div>
      )}
    </Cell>
  );

  const note = !hasVoice
    ? null
    : !voice.enabled
      ? text('voiceOffNote')
      : quiet && !muted
        ? text('quietNote')
        : null;
  return (
    <section
      data-testid="queue-screens"
      aria-label={text('screensTitle')}
      className="flex flex-col gap-3 rounded-surface border border-border-default bg-bg-surface p-4 text-data"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="m-0 flex items-center gap-2 text-body font-semibold">
          <Icon name="share" />
          {text('screensTitle')}
        </h2>
        {note !== null && <span className="text-caption text-text-muted">{note}</span>}
        {/* Beside the title: at the far end the Toast of a call covers it just when it is wanted. */}
        {mute && speaking && (muted || !quiet) && (
          <Button
            variant="secondary"
            size="sm"
            startIcon={muted ? 'volume-loud' : 'volume-cross'}
            loading={muted && mute.busy}
            onClick={() => {
              if (muted) void mute.send({ off: true });
              else mute.ask();
            }}
          >
            {text(muted ? 'unmute' : 'mute')}
          </Button>
        )}
      </div>
      <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3">
        {screens.map(screenCell)}
        {windowCell}
      </ul>
      {screens.length === 0 && (
        <p
          {...(online ? {} : { 'data-testid': 'screens-offline' })}
          className="m-0 text-data text-text-muted"
        >
          {text(online ? 'noScreens' : 'screensOffline')}
        </p>
      )}
      <nav aria-label={voiceText('links')} className="flex flex-wrap gap-x-5 gap-y-2">
        <Link to="/queue/calls" className={LINK}>
          {voiceText('logTitle')}
        </Link>
        {hasVoice && setsVoice && (
          <Link to="/settings/voice" className={LINK}>
            {voiceText('settingsLink')}
          </Link>
        )}
      </nav>
    </section>
  );
}
