// What the waiting-room screen shows of its sound (slice A-10-04; drawing A10Tv, approved
// 2026-12-24): on the top line the speaker, alone while it speaks and with the reason in words when
// it does not; the bar «اضغط لتفعيل الصوت» in the place of the last calls while the browser keeps
// the sound back; and the call itself, with the bars that move while it is heard.
import { CallFlash, Icon, type IconName } from '@shifa/ui';
import type { CSSProperties } from 'react';
import { clockOf, useWaitingText } from '../public-frame.tsx';
import type { ScreenSound } from './voice/hearing.ts';
import { PLAYER_RULES, type PlayerView } from './voice/player.ts';

const square = (units: number): CSSProperties => ({
  width: `calc(var(--tv-unit) * ${String(units)})`,
  height: `calc(var(--tv-unit) * ${String(units)})`,
});
const LINE_ICON = square(11);
const BAR_ICON = square(18);

/** The drawn icon at the TV's own size. */
function TvIcon({ name, style }: { name: IconName; style: CSSProperties }) {
  return (
    <span aria-hidden className="inline-flex shrink-0 *:size-full" style={style}>
      <Icon name={name} />
    </span>
  );
}

/** Why the screen says nothing now, or null while it speaks. Undefined: nothing to show at all. */
function useSoundWords(
  sound: ScreenSound,
  failed: boolean,
  timeZone: string,
): string | null | undefined {
  const t = useWaitingText();
  if (sound.state === 'off' || sound.state === 'show_only') return undefined;
  if (failed) return t('tvSoundNoCalls');
  const time = sound.until === null ? null : clockOf(sound.until, timeZone);
  switch (sound.state) {
    case 'blocked':
      return t('tvSoundBlocked');
    case 'downloading':
      return t('tvSoundDownloading', { percent: sound.percent ?? 0 });
    case 'quiet':
      return time === null ? t('tvSoundQuietAll') : t('tvSoundQuiet', { time });
    case 'muted':
      return time === null ? t('tvSoundQuietAll') : t('tvSoundMuted', { time });
    case 'on':
      return null;
  }
}

/** The sound on the top line. */
export function TvSound({
  sound,
  failed,
  timeZone,
}: {
  sound: ScreenSound;
  /** The numbers cannot be read: no call arrives either. */
  failed: boolean;
  timeZone: string;
}) {
  const t = useWaitingText();
  const words = useSoundWords(sound, failed, timeZone);
  if (words === undefined) return null;
  const icon: IconName =
    words === null
      ? 'volume-loud'
      : sound.state === 'downloading' && !failed
        ? 'volume-small'
        : 'volume-cross';
  return (
    <span
      data-slot="tv-sound"
      role="status"
      className={
        words === null
          ? 'inline-flex items-center tv-gap-2 tv-text-8 font-medium text-text-default'
          : 'inline-flex items-center tv-gap-2 tv-text-8 font-medium text-text-muted'
      }
    >
      <TvIcon name={icon} style={LINE_ICON} />
      {words ?? <span className="sr-only">{t('tvSoundOn')}</span>}
    </span>
  );
}

/**
 * «اضغط لتفعيل الصوت»: a press anywhere on the page does it (`useVoice`), and the bar has the focus
 * so that OK on a remote control presses it.
 */
export function TvTapBar() {
  const t = useWaitingText();
  return (
    // The screen's own bar at the TV's scale, which no button of the design system has.
    // eslint-disable-next-line shifa/no-raw-button -- drawn for the waiting-room screen (A10Tv)
    <button
      type="button"
      // Nothing else on this page takes the focus: a remote control's OK reaches the bar.
      autoFocus
      data-slot="tv-tap"
      className="m-0 flex cursor-pointer items-center justify-center tv-gap-6 border-0 bg-brand-accent tv-px-12 tv-py-4 font-ui tv-text-16 font-bold text-brand-on-accent"
    >
      <TvIcon name="volume-loud" style={BAR_ICON} />
      <span>{t('tvTap')}</span>
      <span className="tv-text-9 font-medium">{t('tvTapHint')}</span>
    </button>
  );
}

/** The call on screen and those behind it, for as long as the player keeps it. */
export function TvCallFlash({ calls }: { calls: PlayerView }) {
  const { shown, waiting } = calls;
  return (
    <CallFlash
      call={
        shown && {
          id: shown.id,
          number: shown.call?.ticketNumber ?? PLAYER_RULES.testNumber,
          to: shown.call?.label ?? '',
          recall: shown.call?.recall ?? false,
        }
      }
      queued={waiting.map((c) => ({ number: c.ticketNumber, to: c.label }))}
      duration={null}
      sounds={shown?.sounds ?? false}
      test={shown !== null && shown.call === null}
    />
  );
}
