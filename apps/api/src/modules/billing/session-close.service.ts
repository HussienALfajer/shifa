// The blind close (spec A-06 criteria 23, 24, 49; slice A-06-05; contract rows «صندوقي» Count,
// «الصناديق» Approve and Send back):
// * `count`: the own session's count per currency, by amount or by notes, every currency of the
//   session once (400 `count_currency`, `note_value`); the expected balance, the difference and
//   the threshold are frozen with it; the session closes, or awaits approval when a currency's
//   difference is above the threshold (never netted across currencies) or the count includes cash
//   the offline sync brought after an earlier one, whatever the difference. The same `commandId`
//   answers the same; another count of a counted session is 409 `already_counted`. A session past
//   its day («لم يُغلق») counts too: that is how it closes.
// * `approve` and `recount`: `billing.cash.approve` in the branch, never on one's own session
//   (403 `own_session`), only while awaiting approval (409 `not_awaiting`), with a note. Approve
//   closes; recount clears the count and the cashier counts again (state «قيد العد»).
// Audit rows carry codes and ids only (never a note or an amount); every change signals.
import { Inject, Injectable } from '@nestjs/common';
import type { ApprovalRequest, CountRequest, Session } from '@shifa/contracts';
import { type CountedNotes, cashSessionCurrency, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { invalid } from './invoices-writes.ts';
import { approvedSession, ownSession, viewFor, type Who } from './session-access.ts';
import { isOverThreshold, NoteValueError, notesTotal, thresholdMinor } from './session-rules.ts';
import { lateOf } from './sessions-late.ts';
import { expectedIn, factsOf } from './sessions-store.ts';
import { auditSession, saveSession } from './sessions-writes.ts';
import { billingValues } from './settings-store.ts';

/** The currencies whose frozen difference is over the threshold, in the catalogue's order. */
async function overOf(tx: Tx, sessionId: string): Promise<Currency[]> {
  const facts = (await factsOf(tx, [sessionId])).get(sessionId);
  return (facts?.currencies ?? []).filter((c) => c.overThreshold === true).map((c) => c.currency);
}

@Injectable()
export class BillingSessionCloseService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  count(who: Who, id: string, body: CountRequest, requestId: string): Promise<Session> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const { row, me } = await (await ownSession(tx, who))(id);
      if (row.countedAt !== null) {
        if (row.countCommandId === body.commandId) return viewFor(tx, who, me, row, this.clock);
        throw new ApiError(409, 'already_counted');
      }
      if (row.state !== 'open' && row.state !== 'counting') {
        throw new ApiError(409, 'session_not_open');
      }
      const facts = (await factsOf(tx, [row.id])).get(row.id);
      const currencies = (facts?.currencies ?? []).map((c) => c.currency);
      const named = body.counts.map((c) => c.currency);
      if (
        named.length !== currencies.length ||
        new Set(named).size !== named.length ||
        named.some((c) => !currencies.includes(c))
      ) {
        throw invalid('body.counts', 'count_currency');
      }
      const counted = new Map<Currency, { minor: bigint; notes: CountedNotes | null }>();
      body.counts.forEach((c, i) => {
        if (c.notes === undefined) {
          counted.set(c.currency, { minor: BigInt(c.amount ?? '0'), notes: null });
          return;
        }
        try {
          counted.set(c.currency, { minor: notesTotal(c.currency, c.notes), notes: c.notes });
        } catch (err) {
          if (err instanceof NoteValueError) {
            throw invalid(`body.counts.${String(i)}.notes`, 'note_value');
          }
          throw err;
        }
      });
      const values = await billingValues(tx, scope.tenantId);
      const expected = facts ? expectedIn(facts) : new Map<Currency, bigint>();
      const over: Currency[] = [];
      for (const currency of currencies) {
        const c = counted.get(currency);
        if (!c) continue;
        const exp = expected.get(currency) ?? 0n;
        const threshold = thresholdMinor(
          currency,
          values.closeThresholdUnits,
          values.cashUnits[currency],
        );
        const difference = c.minor - exp;
        const isOver = isOverThreshold(difference, threshold);
        if (isOver) over.push(currency);
        await tx
          .update(cashSessionCurrency)
          .set({
            countedMinor: c.minor,
            countedNotes: c.notes,
            expectedMinor: exp,
            differenceMinor: difference,
            overThreshold: isOver,
            thresholdMinor: threshold,
          })
          .where(
            and(
              eq(cashSessionCurrency.sessionId, row.id),
              eq(cashSessionCurrency.currency, currency),
            ),
          );
      }
      const at = this.clock.now();
      // Late cash changes what the drawer should hold after the cashier saw a first count: a
      // second count that includes it never closes unseen (security review S3).
      const late = (await lateOf(tx, [row.id])).has(row.id);
      const state = over.length > 0 || late ? 'awaiting_approval' : 'closed';
      const saved = await saveSession(tx, row, at, {
        state,
        countedAt: at,
        countedBy: scope.userId,
        countCommandId: body.commandId,
        closedAt: state === 'closed' ? at : null,
      });
      await auditSession(tx, scope, {
        requestId,
        sessionId: row.id,
        event: 'billing.session_closed',
        data: { state, over, ...(late ? { late } : {}) },
      });
      return viewFor(tx, who, me, saved, this.clock);
    });
  }

  approve(who: Who, id: string, body: ApprovalRequest, requestId: string): Promise<Session> {
    return this.#decide(who, id, requestId, 'billing.close_approved', (at) => ({
      state: 'closed' as const,
      closedAt: at,
      approvedBy: who.scope.userId,
      approvedAt: at,
      approvalNote: body.note,
    }));
  }

  recount(who: Who, id: string, _body: ApprovalRequest, requestId: string): Promise<Session> {
    return this.#decide(who, id, requestId, 'billing.close_sent_back', () => ({
      state: 'counting' as const,
      countedAt: null,
      countedBy: null,
      countCommandId: null,
    }));
  }

  #decide(
    who: Who,
    id: string,
    requestId: string,
    event: 'billing.close_approved' | 'billing.close_sent_back',
    set: (at: Date) => Parameters<typeof saveSession>[3],
  ): Promise<Session> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const { row, me } = await approvedSession(tx, who, id, 'refuse');
      if (row.state !== 'awaiting_approval') throw new ApiError(409, 'not_awaiting');
      const over = await overOf(tx, row.id);
      const at = this.clock.now();
      if (event === 'billing.close_sent_back') {
        await tx
          .update(cashSessionCurrency)
          .set({
            countedMinor: null,
            countedNotes: null,
            expectedMinor: null,
            differenceMinor: null,
            overThreshold: null,
            thresholdMinor: null,
          })
          .where(eq(cashSessionCurrency.sessionId, row.id));
      }
      const saved = await saveSession(tx, row, at, set(at));
      await auditSession(tx, scope, { requestId, sessionId: row.id, event, data: { over } });
      return viewFor(tx, who, me, saved, this.clock);
    });
  }
}
