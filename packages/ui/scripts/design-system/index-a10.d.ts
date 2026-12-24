// The components of A-10 (sheet approved by the owner 2026-12-24, A-10-01), as documentation;
// bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { ButtonProps } from './index.d.ts';

export interface SoundStateProps {
  state: 'on' | 'blocked' | 'downloading' | 'quiet' | 'muted' | 'show_only' | 'off' | 'unknown';
  /** With downloading: 0 to 100. */
  percent?: number;
  /** With quiet and muted: when it speaks again («11:00»). */
  until?: string;
  /** Other words for what it does this moment («تختبر الآن…»). */
  label?: string;
}
export declare const SoundState: (props: SoundStateProps) => unknown;

export interface VolumeSliderProps {
  /** The name read for it. */
  label: string;
  value?: number;
  defaultValue?: number;
  /** 10 by default; -50 for a screen's correction, which then shows its sign. */
  min?: number;
  /** 100 by default; 50 for a correction. */
  max?: number;
  /** 10 by default. */
  step?: number;
  disabled?: boolean;
}
export declare const VolumeSlider: (props: VolumeSliderProps) => unknown;

export interface PlayButtonProps {
  playing?: boolean;
  /** The clip's length: the line along the foot fills with it. */
  durationMs?: number;
  /** What sounds now: another one starts the line again. */
  playId?: string;
  size?: 'md' | 'lg';
  disabled?: ButtonProps['disabled'];
  /** The words at rest, when «استمع» is not enough. */
  label?: string;
  /** What it plays, in a list of many: read after the word. */
  subject?: string;
}
export declare const PlayButton: (props: PlayButtonProps) => unknown;

export interface CallConfirmProps {
  /** The cause and the remedy. */
  text: string;
  title?: string;
  /** «إعادة نداء 13»; without it only the words are drawn. */
  recallLabel?: string;
  /** below: under the words, for a narrow card. */
  actionPlace?: 'beside' | 'below';
  actionSize?: 'sm' | 'md';
}
export declare const CallConfirm: (props: CallConfirmProps) => unknown;
