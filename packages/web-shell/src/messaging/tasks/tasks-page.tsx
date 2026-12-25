// «رسائل بانتظار الإرسال» (slice A-09-06), as the owner approved `A09Tasks` on 2026-12-24: what did not
// go out by itself, soonest appointment first, for a member to send from their own WhatsApp or to
// call; the four choices with their counts, one after another, undo, and the colleague who has a row.
import { Button, Callout, EmptyState, ToggleChip } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { DEFAULT_ZONE, useOnline } from '../../appointments/book/use-booking.ts';
import { useAppointmentText } from '../../appointments/text.ts';
import { dayIn } from '../../appointments/time.ts';
import { PageFailed, PageLoading } from '../../clinical/printing/page-parts.tsx';
import { mayOpen, RefusalCallout } from '../parts.tsx';
import { type TaskFilter, useTasks } from '../reception-data.ts';
import { Foot, ReceptionFrame, RowsBox, useNow, useReception } from '../reception-frame.tsx';
import { useMessagingText } from '../text.ts';
import { RunDialog } from './run-dialog.tsx';
import { TaskLine } from './task-line.tsx';
import { isMine, isSendable, type Said, type TaskDesk, useTask } from './use-task.ts';
import { byDay, dayTitle, refusedWords, whenOf } from './words.ts';

const FILTERS = [
  ['all', 'tasksFilterAll'],
  ['whatsapp', 'tasksFilterWhatsapp'],
  ['call', 'tasksFilterCall'],
  ['no_reply', 'tasksFilterNoReply'],
] as const satisfies readonly (readonly [TaskFilter, string])[];

/** Linked once and not sending now: what would have left by itself comes here. */
const STOPPED: ReadonlySet<string> = new Set([
  'unlinked_by_phone',
  'paused',
  'awaiting_resume',
  'gateway_down',
  'stopped_by_platform',
]);

function SaidCallout({ said, desk }: { said: Said | null; desk: TaskDesk }) {
  const text = useMessagingText();
  const act = useTask(desk);
  if (said === null) return null;
  if (said.kind === 'refused') {
    return (
      <RefusalCallout code={said.code}>{refusedWords(text, said.code, said.who)}</RefusalCallout>
    );
  }
  const { task, how } = said;
  const name = task.patient.name ?? text('nameHidden');
  const title =
    how === 'dismissed'
      ? text('tasksDismissedTitle', { name })
      : text(how === 'call' ? 'tasksCalledTitle' : 'tasksDoneTitle', { name });
  const ofAppointment = task.appointment !== null;
  const body =
    how === 'dismissed'
      ? text(ofAppointment ? 'tasksDismissedTextAppointment' : 'tasksDismissedText')
      : text(ofAppointment ? 'tasksDoneText' : 'tasksDoneTextPlain');
  return (
    <Callout
      tone="info"
      data-testid="tasks-dealt"
      title={title}
      action={
        task.allowed.includes('reopen') ? (
          <Button
            size="sm"
            loading={act.busy}
            disabled={!act.online}
            onClick={() => {
              void act.reopen(task).then((back) => {
                if (back) desk.say(null);
              });
            }}
          >
            {text('undo')}
          </Button>
        ) : undefined
      }
    >
      {body}
    </Callout>
  );
}

export function TasksPage() {
  const text = useMessagingText();
  const days = useAppointmentText();
  const session = useSignedIn();
  const { tenantId, branchId, branchName, open, readOnly } = useReception();
  const [filter, setFilter] = useState<TaskFilter>('all');
  const list = useTasks(tenantId, open ? branchId : null, filter);
  const [said, say] = useState<Said | null>(null);
  const [openedHere, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [running, setRunning] = useState(false);
  const now = useNow();
  const online = useOnline();
  const zone = DEFAULT_ZONE;
  const setOpenedHere = useCallback((id: string, opened: boolean) => {
    setOpened((ids) =>
      opened ? new Set([...ids, id]) : new Set([...ids].filter((known) => known !== id)),
    );
  }, []);
  const desk: TaskDesk = { tenantId, say, openedHere, setOpenedHere };
  const first = list.data?.pages[0];
  const tasks = list.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = first?.counts;
  const today = dayIn(now, zone);
  const mayRun = tasks.filter((t) => isSendable(t) && !isMine(t)).length > 1 && !readOnly;
  const nothing = counts !== undefined && counts.all + counts.no_reply === 0;

  let body = <PageLoading />;
  if (first === undefined) {
    if (list.isError) {
      body = <PageFailed title={text('tasksFailedTitle')} retry={() => void list.refetch()} />;
    }
  } else if (tasks.length === 0) {
    body = (
      <EmptyState
        art="jasmine"
        headingLevel={2}
        title={text(nothing ? 'tasksEmptyTitle' : 'tasksNoneTitle')}
        description={text(nothing ? 'tasksEmptyText' : 'tasksNoneText')}
      />
    );
  } else {
    const groups = byDay(tasks, (task) => whenOf(text, task, zone, now).day);
    body = (
      <RowsBox
        sections={groups.map(([day, rows]) => ({
          key: day,
          title: dayTitle(text, days, day, today),
          count: rows.length,
          rows: rows.map((task) => (
            <TaskLine
              key={task.id}
              task={task}
              desk={desk}
              zone={zone}
              now={now}
              readOnly={readOnly}
            />
          )),
        }))}
      />
    );
  }

  return (
    <ReceptionFrame
      tab="tasks"
      title={text('tasksTitle')}
      description={
        branchName === null ? text('tasksTextPlain') : text('tasksText', { branch: branchName })
      }
      offline={(time) => text('tasksOffline', { time })}
      readAt={list.dataUpdatedAt}
      actions={
        mayRun ? (
          <Button
            startIcon="arrow-forward"
            className="max-md:w-full"
            // Without a network its question could not be answered.
            disabled={!online}
            onClick={() => {
              say(null);
              setRunning(true);
            }}
          >
            {text('tasksRun')}
          </Button>
        ) : undefined
      }
    >
      {first !== undefined && STOPPED.has(first.whatsapp) && (
        <Callout tone="warning" title={text('tasksStoppedTitle')}>
          {text('tasksStoppedText')}
        </Callout>
      )}
      {counts !== undefined && !nothing && (
        <div role="group" aria-label={text('tasksFilterLabel')} className="flex flex-wrap gap-2">
          {FILTERS.map(([key, label]) => (
            <ToggleChip
              key={key}
              pressed={filter === key}
              onClick={() => {
                setFilter(key);
              }}
            >
              {text(label, { count: counts[key] })}
            </ToggleChip>
          ))}
        </div>
      )}
      {!running && <SaidCallout said={said} desk={desk} />}
      {body}
      {list.hasNextPage && (
        <Button
          className="self-start"
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {text('more')}
        </Button>
      )}
      <Foot>{text('tasksFoot')}</Foot>
      {mayOpen(session, 'poster') && (
        <Link
          to="/settings/whatsapp/poster"
          className="self-start text-data text-brand-primary underline"
        >
          {text('tasksPoster')}
        </Link>
      )}
      {running && (
        <RunDialog
          tasks={tasks}
          desk={desk}
          refused={said?.kind === 'refused' ? <SaidCallout said={said} desk={desk} /> : null}
          zone={zone}
          now={now}
          onClose={() => {
            setRunning(false);
          }}
        />
      )}
    </ReceptionFrame>
  );
}
