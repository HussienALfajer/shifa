// «رسائل بانتظار الإرسال» (spec A-09 criteria 20-22, 36, 37, 53; slice A-09-04; the screen
// contract's rows of that page): one list per branch, soonest appointment first, and what a member
// does with a row. What closes a task is written by whatever changed its message; the list reads the
// truth once more, so a row whose reason is gone is not shown even before the worker closed it.
import { Inject, Injectable } from '@nestjs/common';
import type {
  FinishTask,
  TakeTask,
  Task,
  TaskCommand,
  TaskCount,
  TaskList,
  TaskListQuery,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../../access/index.ts';
import { CLOCK, type Clock } from '../../../platform/clock.ts';
import { ApiError } from '../../../platform/errors.ts';
import { memberOfUser } from '../../scheduling/index.ts';
import { assertSends, isSupport, type MessagingWho } from '../access.ts';
import { textFacts, textOf } from '../engine/content.ts';
import type { MessageRow } from '../engine/ledger.ts';
import { Truth } from '../engine/truth-ports.ts';
import { compare, pageOf, placeAt } from '../pages.ts';
import { sessionRow } from '../session-store.ts';
import type { TaskRow } from './no-reply.ts';
import { placeOfItem, viewsOf, waitingIn, withCalls } from './task-store.ts';
import {
  assertMine,
  dealWith,
  type Held,
  holdTask,
  openTask,
  reopen,
  writeTask,
} from './task-writes.ts';

const PAGE = 50;

/** The member of a write: a support session never gets here, nor someone who left the clinic. */
export async function writerOf(tx: Tx, who: MessagingWho): Promise<string> {
  const memberId = await memberOfUser(tx, who.scope.userId);
  if (memberId === null) throw new ApiError(403, 'forbidden');
  return memberId;
}

/** One task as the answer of what was just done with it. */
export async function taskView(
  tx: Tx,
  who: MessagingWho,
  { row, task }: { row: MessageRow; task: TaskRow },
  of: { memberId: string; now: Date },
): Promise<Task> {
  const { tenantId } = who.scope;
  const { items } = await withCalls(tx, tenantId, [{ row, task, reason: task.reason }], of.now);
  const [view] = await viewsOf(tx, who, items, of);
  if (!view) throw new Error('message task not read');
  return view;
}

@Injectable()
export class TasksService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(Truth) private readonly ports: Truth,
  ) {}

  list(who: MessagingWho, { branchId, filter = 'all', cursor }: TaskListQuery): Promise<TaskList> {
    const after = placeAt(cursor);
    return this.tenants.run(who.scope, async (tx) => {
      assertSends(who, branchId);
      const now = this.clock.now();
      const { tenantId, userId } = who.scope;
      const found = await waitingIn(tx, who, branchId, { ports: this.ports, now, quiet: true });
      const { items: open, whatsapp } = await withCalls(tx, tenantId, found.open, now);
      const quiet = found.quiet.map((q) => ({ ...q, callOnly: true }));
      const of = {
        all: open,
        whatsapp: open.filter((i) => !i.callOnly),
        call: open.filter((i) => i.callOnly),
        no_reply: quiet,
      };
      const sorted = [...of[filter]].sort((a, b) => compare(placeOfItem(a), placeOfItem(b)));
      const page = pageOf(sorted, { place: placeOfItem, after, size: PAGE });
      const memberId = isSupport(who) ? null : await memberOfUser(tx, userId);
      return {
        items: await viewsOf(tx, who, page.items, { memberId, now }),
        counts: {
          all: of.all.length,
          whatsapp: of.whatsapp.length,
          call: of.call.length,
          no_reply: of.no_reply.length,
        },
        whatsapp,
        nextCursor: page.nextCursor,
      };
    });
  }

  /** Beside «الرسائل» in the menu: those reminded without an answer are not waiting. */
  count(who: MessagingWho, branchId: string): Promise<TaskCount> {
    return this.tenants.run(who.scope, async (tx) => ({
      count: (await this.openIn(tx, who, branchId)).length,
    }));
  }

  /** When each of the branch's open tasks was made, the oldest first (A-13-02: the home page). */
  async openIn(tx: Tx, who: MessagingWho, branchId: string): Promise<Date[]> {
    assertSends(who, branchId);
    const now = this.clock.now();
    const { open } = await waitingIn(tx, who, branchId, { ports: this.ports, now, quiet: false });
    return open
      .flatMap(({ task }) => (task === null ? [] : [task.createdAt]))
      .sort((a, b) => a.getTime() - b.getTime());
  }

  take(who: MessagingWho, id: string, input: TakeTask): Promise<Task> {
    return this.#act(who, id, async (tx, held, { memberId, now }) => {
      const known = held.task?.version ?? 0;
      const task = await openTask(tx, held, this.ports, now);
      if (task.takenBy === memberId) return { row: held.row, task };
      if (input.takeOver !== true) {
        await assertMine(tx, task, memberId);
        // Given back, dealt with or undone since the screen read it.
        const stands = held.task?.state === 'open' ? known : 0;
        if (input.expectVersion !== stands) {
          throw ApiError.stale({ updatedAt: task.updatedAt.toISOString(), updatedByName: null });
        }
      }
      const set = { takenBy: memberId, takenAt: now };
      return { row: held.row, task: await writeTask(tx, task, set, now) };
    });
  }

  release(who: MessagingWho, id: string): Promise<Task> {
    return this.#act(who, id, async (tx, held, { memberId, now }) => {
      const task = await openTask(tx, held, this.ports, now);
      if (task.takenBy === null) return { row: held.row, task };
      await assertMine(tx, task, memberId);
      const set = { takenBy: null, takenAt: null };
      return { row: held.row, task: await writeTask(tx, task, set, now) };
    });
  }

  done(who: MessagingWho, id: string, { commandId, way }: FinishTask): Promise<Task> {
    return this.#deal(who, id, { state: 'done', commandId, way });
  }

  dismiss(who: MessagingWho, id: string, { commandId }: TaskCommand): Promise<Task> {
    return this.#deal(who, id, { state: 'dismissed', commandId, way: null });
  }

  reopen(who: MessagingWho, id: string, { commandId }: TaskCommand): Promise<Task> {
    return this.#act(who, id, async (tx, held, { now }) => {
      const { row, task } = held;
      if (task?.commandId === commandId) return { row, task };
      return reopen(tx, held, { commandId, ports: this.ports }, now);
    });
  }

  #deal(
    who: MessagingWho,
    id: string,
    of: { state: 'done' | 'dismissed'; commandId: string; way: 'whatsapp' | 'call' | null },
  ): Promise<Task> {
    return this.#act(who, id, async (tx, held, { memberId, now }) => {
      if (held.task?.commandId === of.commandId) return { row: held.row, task: held.task };
      const task = await openTask(tx, held, this.ports, now);
      await assertMine(tx, task, memberId);
      const { row } = held;
      const number = (await sessionRow(tx))?.numberE164 ?? null;
      const facts = await textFacts(tx, who.scope.tenantId, [row], number);
      const { version, index } = textOf(row, facts, now);
      const wording = of.way === 'whatsapp' ? { version, index } : null;
      const phoneE164 = facts.charts.get(row.patientId)?.phone ?? null;
      return dealWith(tx, held, task, { ...of, memberId, wording, phoneE164 }, now);
    });
  }

  /** One member's hand on one row, answered with the row as it stands then. */
  #act(
    who: MessagingWho,
    id: string,
    act: (
      tx: Tx,
      held: Held,
      of: { memberId: string; now: Date },
    ) => Promise<{ row: MessageRow; task: TaskRow }>,
  ): Promise<Task> {
    return this.tenants.run(who.scope, async (tx) => {
      const held = await holdTask(tx, who, id);
      const of = { memberId: await writerOf(tx, who), now: this.clock.now() };
      return taskView(tx, who, await act(tx, held, of), of);
    });
  }
}
