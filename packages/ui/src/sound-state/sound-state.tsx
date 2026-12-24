// SoundState and SoundResult (slice A-10-04), as the owner approved the sheet on 2026-12-24 ("Shifa
// Screens · Clinic web", page "Proposals", A10SheetComponents): how a waiting-room screen sounds
// now, and what one screen did with one call. An icon and words, never the colour alone; amber only
// where somebody has something to do. "Heard" means that the device said it played the sound.
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

export type SoundStateKind =
  | 'on'
  | 'blocked'
  | 'downloading'
  | 'quiet'
  | 'muted'
  | 'show_only'
  | 'off'
  | 'unknown';

/** `none`: the screen has not said; `shown`: it only shows, so nothing was to be heard. */
export type SoundResultKind =
  | 'voice'
  | 'partial'
  | 'chime'
  | 'silent'
  | 'quiet'
  | 'muted'
  | 'missed'
  | 'undone'
  | 'shown'
  | 'none';

type Look = 'ok' | 'warn' | 'info' | 'plain';

const LOOK: Record<Look, string> = {
  ok: 'border-status-success-border bg-status-success-bg text-status-success-fg',
  warn: 'border-status-warning-border bg-status-warning-bg text-status-warning-fg',
  info: 'border-status-info-border bg-status-info-bg text-status-info-fg',
  plain: 'border-status-neutral-border bg-status-neutral-bg text-status-neutral-fg',
};

const STATE: Record<SoundStateKind, readonly [Look, IconName]> = {
  on: ['ok', 'volume-loud'],
  blocked: ['warn', 'volume-cross'],
  downloading: ['info', 'volume-small'],
  quiet: ['plain', 'volume-cross'],
  muted: ['plain', 'volume-cross'],
  show_only: ['plain', 'volume-cross'],
  off: ['plain', 'volume-cross'],
  unknown: ['plain', 'volume-cross'],
};

const RESULT: Record<SoundResultKind, readonly [Look, IconName]> = {
  voice: ['ok', 'volume-loud'],
  partial: ['ok', 'volume-small'],
  chime: ['warn', 'volume-small'],
  silent: ['warn', 'volume-cross'],
  quiet: ['plain', 'volume-cross'],
  muted: ['plain', 'volume-cross'],
  missed: ['warn', 'volume-cross'],
  undone: ['plain', 'volume-cross'],
  shown: ['plain', 'volume-cross'],
  none: ['warn', 'volume-cross'],
};

interface Words {
  state: Record<Exclude<SoundStateKind, 'downloading' | 'quiet' | 'muted'>, string>;
  downloading: (percent: number | undefined) => string;
  quiet: (until: string | undefined) => string;
  muted: (until: string | undefined) => string;
  result: Record<SoundResultKind, string>;
}

const WORDS: Record<Direction, Words> = {
  rtl: {
    state: {
      on: 'الصوت يعمل',
      blocked: 'الصوت غير مفعّل',
      show_only: 'للعرض فقط',
      off: 'الصوت متوقف',
      unknown: 'الصوت غير معروف',
    },
    downloading: (percent) =>
      percent === undefined ? 'ينزّل الأصوات' : `ينزّل الأصوات ${String(percent)}%`,
    quiet: (until) => (until === undefined ? 'صامتة: وقت هادئ' : `صامتة حتى ${until}`),
    muted: (until) => (until === undefined ? 'مكتومة' : `مكتومة حتى ${until}`),
    result: {
      voice: 'سُمع',
      partial: 'سُمع الرقم دون الوجهة',
      chime: 'سُمع الجرس فقط',
      silent: 'ظهر دون صوت',
      quiet: 'ظهر دون صوت: وقت هادئ',
      muted: 'ظهر دون صوت: مكتومة',
      missed: 'وصل متأخرًا فلم يُنطق',
      undone: 'أُلغي قبل أن يُنطق',
      shown: 'ظهر على الشاشة',
      none: 'لا تأكيد',
    },
  },
  ltr: {
    state: {
      on: 'Sound on',
      blocked: 'Sound not enabled',
      show_only: 'Shows only',
      off: 'Sound off',
      unknown: 'Sound unknown',
    },
    downloading: (percent) =>
      percent === undefined ? 'Downloading sounds' : `Downloading sounds ${String(percent)}%`,
    quiet: (until) => (until === undefined ? 'Silent: quiet time' : `Silent until ${until}`),
    muted: (until) => (until === undefined ? 'Muted' : `Muted until ${until}`),
    result: {
      voice: 'Heard',
      partial: 'Number heard, not the place',
      chime: 'Only the chime was heard',
      silent: 'Shown without sound',
      quiet: 'Shown without sound: quiet time',
      muted: 'Shown without sound: muted',
      missed: 'Arrived too late to be said',
      undone: 'Taken back before it was said',
      shown: 'Shown on the screen',
      none: 'No confirmation',
    },
  },
};

function Chip({
  slot,
  look: [look, icon],
  className,
  children,
}: {
  slot: string;
  look: readonly [Look, IconName];
  className: string | undefined;
  children: ReactNode;
}) {
  return (
    <span
      data-slot={slot}
      data-look={look}
      className={cn(
        'inline-flex min-h-6 max-w-full items-center gap-1 rounded-pill border px-2 font-ui text-caption leading-heading font-medium',
        LOOK[look],
        className,
      )}
    >
      <Icon name={icon} />
      <span className="min-w-0 break-words">{children}</span>
    </span>
  );
}

export interface SoundStateProps {
  state: SoundStateKind;
  /** With `downloading`: 0 to 100. */
  percent?: number | undefined;
  /** With `quiet` and `muted`: when it speaks again, as a clock («11:00»). */
  until?: string | undefined;
  /** Other words for what it does this moment («تختبر الآن…»). */
  label?: string | undefined;
  className?: string | undefined;
}

export function SoundState({ state, percent, until, label, className }: SoundStateProps) {
  const words = WORDS[useDirection()];
  const text =
    state === 'downloading'
      ? words.downloading(percent)
      : state === 'quiet'
        ? words.quiet(until)
        : state === 'muted'
          ? words.muted(until)
          : words.state[state];
  return (
    <Chip slot="sound-state" look={STATE[state]} className={className}>
      {label ?? text}
    </Chip>
  );
}

export interface SoundResultProps {
  result: SoundResultKind;
  className?: string | undefined;
}

/** What one screen did with one call. */
export function SoundResult({ result, className }: SoundResultProps) {
  const words = WORDS[useDirection()];
  return (
    <Chip slot="sound-result" look={RESULT[result]} className={className}>
      {words.result[result]}
    </Chip>
  );
}
