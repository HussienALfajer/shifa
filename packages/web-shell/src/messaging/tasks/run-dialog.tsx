// «أرسلها بالتتالي» (slice A-09-06; `A09Tasks`, state `run`; improvement 5): one message after another,
// each opened in WhatsApp by a press of its own and asked about before the next. Nothing goes out by
// itself, and what is skipped stays on the list.
import { Button, Dialog, DialogActions, DialogContent, MessageBubble } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import type { Task } from '../reception-data.ts';
import { useMessagingText } from '../text.ts';
import { isMine, isSendable, type TaskDesk, useTask } from './use-task.ts';
import { EVENT_WORD, whenOf } from './words.ts';

export function RunDialog({
  tasks,
  desk,
  refused,
  zone,
  now,
  onClose,
}: {
  /** The list as it stands: what was dealt with leaves it by itself. */
  tasks: readonly Task[];
  desk: TaskDesk;
  /** Why the last command changed nothing, in the list's words. */
  refused: ReactNode;
  zone: string;
  now: number;
  onClose: () => void;
}) {
  const text = useMessagingText();
  const act = useTask(desk);
  const [passed, setPassed] = useState<ReadonlySet<string>>(new Set());
  const left = tasks.filter((t) => isSendable(t) && !passed.has(t.id));
  // One is stayed with until it is answered or gone: a sooner one that arrives meanwhile, while the
  // member is in WhatsApp, never takes the place of the one the question is about.
  const [heldId, hold] = useState<string | null>(null);
  const task = left.find((t) => t.id === heldId) ?? left[0];
  if (task !== undefined && task.id !== heldId) hold(task.id);
  const pass = (id: string) => {
    setPassed((ids) => new Set([...ids, id]));
  };
  const asks = task !== undefined && (isMine(task) || desk.openedHere.has(task.id));
  const when = task && whenOf(text, task, zone, now);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={task ? (task.patient.name ?? text('nameHidden')) : text('runEndTitle')}
        description={
          task && when
            ? [
                text('runLeft', { count: left.length }),
                text(EVENT_WORD[task.event]),
                `${when.time} ${when.left}`,
              ].join(' · ')
            : text('runEndText')
        }
        closeLabel={text('close')}
      >
        {refused}
        {task && <MessageBubble note={text('runNote')} text={task.text ?? ''} />}
        {task && asks && (
          <p role="status" className="m-0 text-data leading-body font-semibold">
            {text('runAsk')}
          </p>
        )}
        <DialogActions>
          {task === undefined ? (
            <Button variant="primary" onClick={onClose}>
              {text('ok')}
            </Button>
          ) : asks ? (
            <>
              <Button
                disabled={act.busy || !act.online}
                onClick={() => {
                  // Given back first: a row that stays taken would hide it from the others.
                  void act.notSent(task).then((back) => {
                    if (back) pass(task.id);
                  });
                }}
              >
                {text('runNo')}
              </Button>
              <Button
                variant="primary"
                startIcon="check"
                loading={act.busy}
                disabled={!act.online}
                onClick={() => {
                  void act.done(task).then((done) => {
                    if (done) pass(task.id);
                  });
                }}
              >
                {text('runYes')}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                disabled={act.busy}
                onClick={() => {
                  pass(task.id);
                }}
              >
                {text('runSkip')}
              </Button>
              <Button
                variant="primary"
                startIcon="share"
                loading={act.busy}
                disabled={!act.online}
                onClick={() => void act.open(task)}
              >
                {text('runOpen')}
              </Button>
            </>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
