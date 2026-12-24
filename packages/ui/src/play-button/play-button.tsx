// PlayButton (slice A-10-04), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A10SheetComponents): «استمع» to one clip or a whole call, and «أوقفه» while
// it sounds. A line along its foot fills over the clip's length; none under reduced motion. The
// sound itself is the caller's: this button says what is playing and what was pressed.
import { Button as BaseButton } from '@ui-sdk/react/button';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';

const WORDS = {
  rtl: { play: 'استمع', stop: 'أوقفه' },
  ltr: { play: 'Listen', stop: 'Stop' },
} as const;

export interface PlayButtonProps {
  playing: boolean;
  /** How long the sound lasts, in milliseconds: the line fills with it. */
  durationMs?: number | undefined;
  /** What sounds now: another one starts the line again when `playing` stays on between two. */
  playId?: string | undefined;
  onPlay: () => void;
  onStop: () => void;
  /** md 44 px (default), lg 52 px. */
  size?: 'md' | 'lg' | undefined;
  disabled?: boolean | undefined;
  /** The words at rest, when «استمع» is not enough («استمع إلى نداء كامل»). */
  label?: string | undefined;
  /** What it plays, in a list of many («العيادة رقم 3»): read after the word. */
  subject?: string | undefined;
  /** The id of the words that say why it is disabled. */
  'aria-describedby'?: string | undefined;
  className?: string | undefined;
}

export function PlayButton({
  playing,
  durationMs,
  playId,
  onPlay,
  onStop,
  size = 'md',
  disabled = false,
  label,
  subject,
  'aria-describedby': describedBy,
  className,
}: PlayButtonProps) {
  const words = WORDS[useDirection()];
  const text = playing ? words.stop : (label ?? words.play);
  return (
    <BaseButton
      type="button"
      data-slot="play-button"
      disabled={disabled}
      {...(subject === undefined ? {} : { 'aria-label': `${text}: ${subject}` })}
      {...(describedBy === undefined ? {} : { 'aria-describedby': describedBy })}
      onClick={() => {
        if (playing) onStop();
        else onPlay();
      }}
      className={cn(
        'relative inline-flex max-w-full shrink-0 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-control border py-0.5 font-ui leading-heading font-medium',
        'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
        size === 'lg'
          ? 'min-h-(--shifa-size-control-lg) px-5 text-body'
          : 'min-h-(--shifa-size-control-md) px-3 text-data',
        // After the size: tailwind-merge drops a line height that comes before a text size.
        'leading-heading',
        playing
          ? 'border-brand-primary bg-selection-default text-brand-primary'
          : 'border-border-strong bg-bg-surface text-text-default hover:bg-selection-subtle',
        'disabled:cursor-not-allowed disabled:border-border-default disabled:bg-bg-surface-raised disabled:text-text-disabled',
        className,
      )}
    >
      <Icon name={playing ? 'stop' : 'play'} size="md" />
      <span className="min-w-0 break-words">{text}</span>
      {playing && durationMs !== undefined && durationMs > 0 && (
        <span
          key={playId}
          data-slot="play-progress"
          aria-hidden="true"
          style={{ animationDuration: `${String(durationMs)}ms` }}
          className="absolute inset-x-0 bottom-0 h-0.5 origin-reading-start animate-play-progress bg-brand-primary motion-reduce:animate-none"
        />
      )}
    </BaseButton>
  );
}
