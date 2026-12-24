// «سجل النداءات» and the reception window's reports (spec A-10 criteria 21, 24, 42; slice A-10-03).
// * The log: `queue.view` in the branch (404 elsewhere); the branch's calls of today in its own
//   zone, newest first, in pages, with what each screen did and the day's totals. A doctor, or a
//   member "my patients only" limits, reads their own calls, whoever they ask for. Numbers and
//   places only, never a patient's name.
// * The window's report: `queue.manage` in the branch; what it did with the calls, and its sound.
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  CALL_LOG_RULES,
  type CallLog,
  type CallLogItem,
  type CallLogQuery,
  type WindowVoiceReport,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { FixedWindows } from '../../platform/fixed-windows.ts';
import { namesByUser } from '../appointments/index.ts';
import { viewReach, type Who } from './access.ts';
import { branchZone } from './day.ts';
import { type DayCall, heardState, resultsOf, todaysCalls } from './voice-heard.ts';
import { VOICE_REPORT_LIMITS, writeReport } from './voice-results.ts';
import { loadVoice } from './voice-state.ts';

const cursorOf = (call: { at: Date; id: string }) => `${String(call.at.getTime())}_${call.id}`;

/** Whether `call` comes after the cursor's in the log (older, or the same moment's lower id). */
function after(call: DayCall, cursor: string): boolean {
  const [ms = '', id = ''] = cursor.split('_');
  const at = call.at.getTime();
  return at < Number(ms) || (at === Number(ms) && call.id < id);
}

@Injectable()
export class CallLogService {
  readonly #log = new Logger('Voice');
  readonly #reports = new FixedWindows(VOICE_REPORT_LIMITS.reports, VOICE_REPORT_LIMITS.windowMs);

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(who: Who, query: CallLogQuery): Promise<CallLog> {
    return this.tenants.read(who.scope, async (tx) => {
      const reach = await viewReach(tx, who, query.branchId);
      const timeZone = await branchZone(tx, query.branchId);
      const now = this.clock.now();
      const memberId = reach.reach === 'own' ? reach.me : query.memberId;
      const calls = (await todaysCalls(tx, query.branchId, now)).filter(
        (c) => memberId === undefined || c.memberId === memberId,
      );
      const results = await resultsOf(
        tx,
        calls.map((c) => c.id),
      );
      const read = calls.map((call) => {
        const own = results.get(call.id) ?? [];
        return { call, results: own, state: heardState(call, own, now) };
      });
      const standing = read.filter((r) => r.call.undoneAt === null);
      const unheard = standing.filter((r) => r.state === 'unconfirmed');
      const { cursor } = query;
      const rest = (query.unheard ? unheard : read).filter(
        (r) => cursor === undefined || after(r.call, cursor),
      );
      const page = rest.slice(0, CALL_LOG_RULES.page);
      const last = page.at(-1);
      return {
        timeZone,
        items: await this.#items(tx, page),
        summary: {
          calls: standing.length,
          heard: standing.filter((r) => r.state === 'heard').length,
          unheard: unheard.length,
          recalls: standing.filter((r) => r.call.kind === 'recall').length,
        },
        voiceEnabled: (await loadVoice(tx, query.branchId, now)) !== null,
        nextCursor: last && rest.length > page.length ? cursorOf(last.call) : null,
      };
    });
  }

  async report(who: Who, body: WindowVoiceReport): Promise<void> {
    const { branchId, ...report } = body;
    const now = this.clock.now();
    await this.tenants.run(who.scope, async (tx) => {
      const { here } = who.permissions.rolesGranting(who.principal, 'queue.manage', branchId);
      if (here.length === 0) throw new NotFoundException();
      await branchZone(tx, branchId);
      const key = `${who.scope.userId}:${branchId.toLowerCase()}`;
      const wait = this.#reports.blocked(key, now.getTime());
      if (wait !== null) throw ApiError.rateLimited(wait);
      this.#reports.add(key, now.getTime());
      const from = { tenantId: who.scope.tenantId, branchId, screen: null };
      const ignored = await writeReport(tx, from, report, now);
      if (ignored > 0) this.#log.warn({ branchId, ignored }, 'voice results of unknown calls');
    });
  }

  async #items(
    tx: Tx,
    page: readonly (Pick<CallLogItem, 'results' | 'state'> & { call: DayCall })[],
  ): Promise<CallLogItem[]> {
    const names = await namesByUser(
      tx,
      page.map((r) => r.call.calledBy),
    );
    return page.map(({ call, results, state }) => ({
      callId: call.id,
      at: call.at.toISOString(),
      ticketNumber: call.ticketNumber,
      destination: call.roomName ?? call.doctorName,
      doctorName: call.doctorName,
      calledBy: names.get(call.calledBy) ?? null,
      kind: call.kind,
      undone: call.undoneAt !== null,
      state,
      results,
    }));
  }
}
