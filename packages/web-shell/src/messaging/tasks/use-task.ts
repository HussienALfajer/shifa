// What a member does with one waiting message (slice A-09-06; spec A-09 criteria 21, 36, 53). Opening
// WhatsApp marks nothing: the server first notes who has the row, then the chat opens with the text
// typed in, and the row asks «هل أُرسلت؟» until that is answered, after a reload too. The phone and
// the text leave the page only in the link WhatsApp opens (OD-158).
import { useQueryClient } from '@tanstack/react-query';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { hasWhatsAppApp, openOutside, whatsappUrl } from '../../appointments/links.ts';
import { useShell } from '../../providers.tsx';
import { type Outcome, useCommand } from '../data.ts';
import { historyKey, type Task, taskCalls, tasksKey } from '../reception-data.ts';

export type Dealt = 'whatsapp' | 'call' | 'dismissed';

/** What the page says above the list. */
export type Said =
  | { kind: 'dealt'; task: Task; how: Dealt }
  | { kind: 'refused'; code: string; who?: string | undefined };

export interface TaskDesk {
  tenantId: string;
  say: (said: Said | null) => void;
  /** Opened without a network: the server knows nothing of it, this page asks. */
  openedHere: ReadonlySet<string>;
  setOpenedHere: (id: string, opened: boolean) => void;
}

/** Mine to answer: only who may finish a taken row has it. */
export const isMine = (task: Task) => task.taken !== null && task.allowed.includes('done');

export const isTheirs = (task: Task) => task.allowed.includes('take_over');

/** May go out by WhatsApp now, by this member. */
export const isSendable = (task: Task) =>
  task.allowed.includes('open') && !task.callOnly && task.text !== null && task.phone !== null;

export function useTask(desk: TaskDesk) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const online = useOnline();
  const { busy, send } = useCommand();

  const reread = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: tasksKey(desk.tenantId) }),
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[1] === desk.tenantId && queryKey.includes('task-count'),
      }),
      queryClient.invalidateQueries({ queryKey: historyKey(desk.tenantId) }),
    ]);

  /** The answer, or null with what the page says; the list is read again either way. */
  async function settled(outcome: Outcome<Task>): Promise<Task | null> {
    if (outcome.kind === 'refused') {
      if (outcome.code === 'busy') return null;
      desk.say({ kind: 'refused', code: outcome.code, who: outcome.who });
      if (outcome.code !== 'network') await reread();
      return null;
    }
    await reread();
    return outcome.data;
  }

  const openChat = (task: Task): boolean => {
    if (task.phone === null || task.text === null) return false;
    openOutside(whatsappUrl(task.phone, task.text, hasWhatsAppApp()));
    return true;
  };

  /** Whether WhatsApp opened. */
  async function open(task: Task): Promise<boolean> {
    if (!isSendable(task)) return false;
    if (!online) {
      desk.setOpenedHere(task.id, true);
      return openChat(task);
    }
    const outcome = await send(taskCalls(shell.api, task).take(false), `take ${task.id}`);
    // The browser opens a window only just after the press: before the list is read again.
    const opened = outcome.kind === 'ok' && openChat(outcome.data);
    if (outcome.kind === 'ok') desk.say(null);
    await settled(outcome);
    return opened;
  }

  async function deal(task: Task, how: Dealt): Promise<boolean> {
    const calls = taskCalls(shell.api, task);
    const outcome = await send(
      how === 'dismissed' ? calls.dismiss : calls.done(how),
      `${how} ${task.id}`,
    );
    const after = await settled(outcome);
    if (after === null) return false;
    desk.setOpenedHere(task.id, false);
    desk.say({ kind: 'dealt', task: after, how });
    return true;
  }

  async function notSent(task: Task): Promise<boolean> {
    desk.setOpenedHere(task.id, false);
    if (task.taken === null) return true;
    return (
      (await settled(await send(taskCalls(shell.api, task).release, `release ${task.id}`))) !== null
    );
  }

  return {
    busy,
    online,
    open,
    // Said to have gone by WhatsApp only when it was opened from here: else the patient was called.
    done: (task: Task) =>
      deal(
        task,
        !task.callOnly && (isMine(task) || desk.openedHere.has(task.id)) ? 'whatsapp' : 'call',
      ),
    dismiss: (task: Task) => deal(task, 'dismissed'),
    notSent,
    takeOver: async (task: Task) =>
      settled(await send(taskCalls(shell.api, task).take(true), `over ${task.id}`)),
    reopen: async (task: Task) =>
      settled(await send(taskCalls(shell.api, task).reopen, `reopen ${task.id}`)),
  };
}
