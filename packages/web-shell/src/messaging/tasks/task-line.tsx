// One waiting message on the list (slice A-09-06; `A09Tasks`): MessageTaskRow with its commands. An
// appointment moved or cancelled without a word sends a patient to a closed door, so putting such a
// message aside is asked once.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  MessageTaskRow,
  type MessageTaskState,
} from '@shifa/ui';
import { useState } from 'react';
import { telUrl } from '../../appointments/links.ts';
import type { Task } from '../reception-data.ts';
import { momentOf, useMessagingText } from '../text.ts';
import { isMine, isSendable, isTheirs, type TaskDesk, useTask } from './use-task.ts';
import { EVENT_WORD, whenOf, whyOf } from './words.ts';

function stateOf(task: Task, openedHere: boolean): MessageTaskState {
  if (isTheirs(task)) return 'taken';
  if (task.callOnly) return 'callOnly';
  return isMine(task) || openedHere ? 'asking' : 'idle';
}

export function TaskLine({
  task,
  desk,
  zone,
  now,
  readOnly,
}: {
  task: Task;
  desk: TaskDesk;
  zone: string;
  now: number;
  readOnly: boolean;
}) {
  const text = useMessagingText();
  const act = useTask(desk);
  const [asking, setAsking] = useState(false);
  const { time, left } = whenOf(text, task, zone, now);
  const name = task.patient.name ?? text('nameHidden');
  const state = stateOf(task, desk.openedHere.has(task.id));
  const may = (action: Task['allowed'][number]) => task.allowed.includes(action);
  return (
    <>
      <MessageTaskRow
        task={{
          time,
          left,
          name,
          event: text(EVENT_WORD[task.event]),
          doctor:
            task.event === 'installment'
              ? text('accounting')
              : (task.appointment?.doctorName ?? undefined),
          why: whyOf(text, task),
          takenBy: task.taken
            ? { name: task.taken.name ?? '', at: momentOf(text, task.taken.at, now) }
            : undefined,
        }}
        state={state}
        offline={!act.online}
        disabled={readOnly}
        callHref={task.phone === null ? undefined : telUrl(task.phone)}
        onOpen={isSendable(task) ? () => void act.open(task) : undefined}
        onDone={may('done') ? () => void act.done(task) : undefined}
        onNotSent={() => void act.notSent(task)}
        onTakeOver={may('take_over') ? () => void act.takeOver(task) : undefined}
        onDismiss={
          may('dismiss')
            ? () => {
                if (task.event === 'moved' || task.event === 'cancelled') setAsking(true);
                else void act.dismiss(task);
              }
            : undefined
        }
      />
      {asking && (
        <AlertDialog open onOpenChange={setAsking}>
          <AlertDialogContent
            title={text('tasksDismissTitle', { name })}
            description={text(
              task.event === 'moved' ? 'tasksDismissMoved' : 'tasksDismissCancelled',
            )}
          >
            <AlertDialogCancel>{text('tasksDismissKeep')}</AlertDialogCancel>
            <AlertDialogAction onAction={() => act.dismiss(task)}>
              {text('tasksDismissConfirm')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
