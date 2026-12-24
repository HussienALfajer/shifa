// The components of A-09 (sheet approved by the owner 2026-12-24, A-09-01), as documentation;
// bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { BadgeProps, IconProps } from './index.d.ts';

export interface MessageStateProps {
  state:
    | 'waiting'
    | 'sent'
    | 'delivered'
    | 'read'
    | 'failed'
    | 'maybe'
    | 'dropped'
    | 'manual'
    | 'called';
  /** Why, under the state. */
  reason?: string;
  /** Other words for the state. */
  label?: string;
}
export declare const MessageState: (props: MessageStateProps) => unknown;

export interface MessageBubbleProps {
  /** The message, word for word; line breaks are kept. */
  text: string;
  /** Its hour, once it went out. */
  time?: string;
  /** A line over the bubble. */
  note?: string;
  loading?: boolean;
}
export declare const MessageBubble: (props: MessageBubbleProps) => unknown;

export interface MessageTaskRowProps {
  task: {
    time: string;
    /** How far it is («بعد 48 د»). */
    left: string;
    name: string;
    event: string;
    doctor?: string;
    /** Why it did not go out by itself. */
    why: { text: string; tone?: BadgeProps['tone']; icon?: IconProps['name'] };
    /** With taken: who opened it, and when. */
    takenBy?: { name: string; at: string };
  };
  state?: 'idle' | 'asking' | 'taken' | 'callOnly';
  /** No network, beside any state: what the server has to hear waits; the call goes on. */
  offline?: boolean;
  /** tel: and the number; no «اتصال» without it. */
  callHref?: string;
  /** Draws «تجاهل». */
  dismissible?: boolean;
  /** Somebody who only reads: every action off. */
  disabled?: boolean;
}
export declare const MessageTaskRow: (props: MessageTaskRowProps) => unknown;

export interface NoticeItemProps {
  tone?: 'neutral' | 'info' | 'warning' | 'danger';
  icon: IconProps['name'];
  title: string;
  detail?: string;
  /** When, in words («قبل 11 دقيقة»). */
  at: string;
  unread?: boolean;
  link?: { label: string; href: string };
}
export declare const NoticeItem: (props: NoticeItemProps) => unknown;
