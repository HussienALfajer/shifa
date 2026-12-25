// MessageTaskRow (slice A-09-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens ·
// Clinic web", page "Proposals", A09SheetComponents; in its list on A09Tasks): one message that a
// member has to send by hand or tell by phone. «افتح واتساب» comes first; once pressed, the
// question «هل أُرسلت؟» takes the buttons' place, because only the member knows. The row sends
// nothing and knows no link of WhatsApp: the screen does.
import { useEffect, useId, useRef } from 'react';
import { Badge, type BadgeTone } from '../badge/badge.tsx';
import { Button, buttonClasses } from '../button/button.tsx';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';

export type MessageTaskState = 'idle' | 'asking' | 'taken' | 'callOnly';

const WORDS = {
  rtl: {
    open: 'افتح واتساب',
    call: 'اتصال',
    done: 'تم',
    dismiss: 'تجاهل',
    ask: 'هل أُرسلت؟',
    yes: 'نعم، تم',
    no: 'لا، أعدها إلى القائمة',
    takeOver: 'أكملها أنا',
    taken: (name: string, at: string) => `فتحها ${name} ${at}`,
  },
  ltr: {
    open: 'Open WhatsApp',
    call: 'Call',
    done: 'Done',
    dismiss: 'Skip',
    ask: 'Was it sent?',
    yes: 'Yes, done',
    no: 'No, back to the list',
    takeOver: 'I will finish it',
    taken: (name: string, at: string) => `Opened by ${name} ${at}`,
  },
} as const;

export interface MessageTask {
  /** The appointment's hour, or a date («11:30», «24/12»). */
  time: string;
  /** How far it is («بعد 48 د»). */
  left: string;
  name: string;
  /** What the message is about («تأخّر الطبيب 30 د»). */
  event: string;
  doctor?: string | undefined;
  /** Why it did not go out by itself. */
  why: { text: string; tone?: BadgeTone | undefined; icon?: IconName | undefined };
  /** With `taken`: who opened it, and when. */
  takenBy?: { name: string; at: string } | undefined;
}

type Act = (() => unknown) | undefined;

export interface MessageTaskRowProps {
  task: MessageTask;
  /** `callOnly`: the patient stopped the messages, or no time is left. */
  state?: MessageTaskState | undefined;
  /**
   * No network, whatever the state: what the server has to hear waits; the call goes on, and so does
   * «افتح واتساب» where the state offers it.
   */
  offline?: boolean | undefined;
  /** `tel:` and the number; no «اتصال» without it. */
  callHref?: string | undefined;
  /** «افتح واتساب». An action that is not given is not drawn, here and below. */
  onOpen?: Act;
  /** «تم», and «نعم، تم» after the question. */
  onDone?: Act;
  /** «لا، أعدها إلى القائمة». */
  onNotSent?: Act;
  /** «تجاهل». */
  onDismiss?: Act;
  /** «أكملها أنا». */
  onTakeOver?: Act;
  /** Somebody who only reads (a support session): every action off. */
  disabled?: boolean | undefined;
  className?: string | undefined;
}

export function MessageTaskRow({
  task,
  state = 'idle',
  offline = false,
  callHref,
  onOpen,
  onDone,
  onNotSent,
  onDismiss,
  onTakeOver,
  disabled = false,
  className,
}: MessageTaskRowProps) {
  const words = WORDS[useDirection()];
  const nameId = useId();
  const askId = useId();
  const tools = useRef<HTMLDivElement>(null);
  // The pressed button goes with its state: the focus moves to the first of the new ones, so that
  // the keyboard and a screen reader stay in the row (and hear the question). Only the buttons that
  // change the state count, and only until the person goes elsewhere: a row that changes by itself
  // later never takes the focus.
  const pressed = useRef(false);
  const before = useRef(state);
  useEffect(() => {
    if (before.current === state) return;
    before.current = state;
    if (!pressed.current) return;
    pressed.current = false;
    const lost = document.activeElement === document.body || document.activeElement === null;
    if (lost) tools.current?.querySelector<HTMLElement>('a, button:not([disabled])')?.focus();
  }, [state]);
  useEffect(() => {
    const elsewhere = (event: Event) => {
      if (tools.current?.contains(event.target as Node) !== true) pressed.current = false;
    };
    document.addEventListener('pointerdown', elsewhere, true);
    document.addEventListener('focusin', elsewhere, true);
    return () => {
      document.removeEventListener('pointerdown', elsewhere, true);
      document.removeEventListener('focusin', elsewhere, true);
    };
  }, []);
  const press = (act: () => unknown) => () => {
    pressed.current = true;
    act();
  };
  const callOnly = state === 'callOnly';
  const waits = disabled || offline;

  return (
    <div
      data-slot="message-task-row"
      data-state={state}
      data-offline={offline ? 'true' : undefined}
      role="group"
      aria-labelledby={nameId}
      className={cn(
        '@container min-w-0 font-ui text-text-default',
        state === 'asking' && 'bg-selection-subtle',
        state === 'taken' && 'bg-bg-surface-raised',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex w-(--shifa-width-20) shrink-0 flex-col text-caption leading-heading text-text-muted @message-row:w-(--shifa-width-24)">
          <b className="text-body font-semibold text-text-default tabular-nums">{task.time}</b>
          <span>{task.left}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <strong id={nameId} className="text-data leading-body font-semibold break-words">
            {task.name}
          </strong>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption leading-body text-text-muted">
            <span className="min-w-0">{task.event}</span>
            {task.doctor !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span className="min-w-0">{task.doctor}</span>
              </>
            )}
            <Badge tone={task.why.tone ?? 'neutral'} icon={task.why.icon ?? 'minus'}>
              {task.why.text}
            </Badge>
          </div>
        </div>
        <div
          // A new element per set of actions: a pressed button never turns into another one under
          // the finger or the focus.
          key={state === 'asking' || state === 'taken' ? state : 'open'}
          ref={tools}
          {...(state === 'asking' ? { role: 'group', 'aria-labelledby': askId } : {})}
          className="flex basis-full flex-wrap items-center gap-2 @message-row:basis-auto @message-row:justify-end"
        >
          {state === 'asking' ? (
            <>
              <b id={askId} className="text-data leading-body font-semibold">
                {words.ask}
              </b>
              {onDone && (
                <Button
                  variant="primary"
                  size="sm"
                  startIcon="check"
                  disabled={waits}
                  onClick={onDone}
                >
                  {words.yes}
                </Button>
              )}
              {onNotSent && (
                <Button size="sm" disabled={waits} onClick={press(onNotSent)}>
                  {words.no}
                </Button>
              )}
            </>
          ) : state === 'taken' ? (
            <>
              <Badge tone="info">
                {words.taken(task.takenBy?.name ?? '', task.takenBy?.at ?? '')}
              </Badge>
              {onTakeOver && (
                <Button variant="ghost" size="sm" disabled={waits} onClick={press(onTakeOver)}>
                  {words.takeOver}
                </Button>
              )}
            </>
          ) : (
            <>
              {!callOnly && onOpen && (
                <Button
                  size="sm"
                  startIcon="share"
                  // On a phone a line of its own, so that the others stay together under it.
                  className="basis-full @message-row:basis-auto"
                  disabled={disabled}
                  onClick={press(onOpen)}
                >
                  {words.open}
                </Button>
              )}
              {callHref !== undefined && !disabled && (
                <a
                  href={callHref}
                  className={cn(
                    buttonClasses({ variant: callOnly ? 'secondary' : 'ghost', size: 'sm' }),
                    'no-underline',
                  )}
                >
                  <Icon name="phone" />
                  <span>{words.call}</span>
                </a>
              )}
              {onDone && (
                <Button
                  variant="ghost"
                  size="sm"
                  startIcon="check"
                  disabled={waits}
                  onClick={onDone}
                >
                  {words.done}
                </Button>
              )}
              {onDismiss && (
                <Button variant="ghost" size="sm" disabled={waits} onClick={onDismiss}>
                  {words.dismiss}
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
