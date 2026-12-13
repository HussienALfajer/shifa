// Exchange rates (spec A-06 criteria 5–8, 33, 34, 50; slice A-06-03; contract rows «أسعار اليوم»,
// «أسعار الصرف», the no-rate and stale rows of «الدفع», the override bound check):
// * `now`: the rates in force in a branch (`billing.view` there; 404 a branch the clinic does not
//   have, 403 `branch_not_held` one the member holds no role in);
// * `history`: one scope's rows, newest first, the total and the scope's rate in force;
// * `enter`: a rate for the clinic or a branch (`billing.rates.manage`, in that branch for a
//   branch rate), or the end of a branch rate. One value fills receive and give; give ≤ receive.
//   The time is now or later in the branch day (a few minutes of a device's clock behind now are
//   taken as now). Guards: none for a scope's first rate (a branch's first is still measured
//   against the clinic's rate in force for `old_pound` and `large_change`); `old_pound` with the
//   previous rate; 409 `large_change` until confirmed with a reason. The clinic's entries run one
//   at a time (the setup row is locked), so "the previous rate" is never raced. Audit
//   `billing.rate_entered` with codes only; signal `billing.rates` on each branch it reaches;
// * `checkOverride`: the bound A-06-06 applies to a payment's own rate (400
//   `override_out_of_bound` with `maxPct`).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  EnterRateRequest,
  EnterRateResult,
  RateHistory,
  RatesNow,
  ValidationIssueReason,
} from '@shifa/contracts';
import { auditEvent, exchangeRate, type Tx } from '@shifa/db';
import { type Currency, dec, isRateText } from '@shifa/money';
import { count } from 'drizzle-orm';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { type ErrorFigures, RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { signal } from '../realtime/index.ts';
import { checkEntry, chooseRate, overLimit, overrideVerdict } from './rate-rules.ts';
import {
  branchDay,
  historyPage,
  latestInScope,
  ratesNow,
  rowsForBranch,
  type StoredRate,
  toWire,
} from './rates-store.ts';
import { activeBranches, billingValues, enabledByBranch, lockSetup } from './settings-store.ts';

export interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

interface Scope {
  base: Currency;
  currency: Currency;
  branchId: string | null;
}

interface NewRow {
  receive: string | null;
  give: string | null;
  changePct: string | null;
  reason: string | null;
  endsBranchOverride: boolean;
  largeChange: boolean;
}

/** A device's clock this far behind the server still means "now". */
const NOW_TOLERANCE_MS = 5 * 60_000;

function invalid(path: string, reason: ValidationIssueReason, figures?: ErrorFigures) {
  return new RequestValidationError([{ path, code: 'custom', reason }], figures);
}

@Injectable()
export class BillingRatesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  now(who: Who, branchId: string): Promise<RatesNow> {
    return this.tenants.run(who.scope, async (tx) => {
      const branch = await this.#branch(tx, branchId);
      const { here, elsewhere } = who.permissions.rolesGranting(
        who.principal,
        'billing.view',
        branchId,
      );
      if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
      return this.#ratesNow(tx, who.scope.tenantId, branch);
    });
  }

  history(
    who: Who,
    query: {
      currency: Currency;
      scope: 'clinic' | 'branch';
      branchId?: string | undefined;
      cursor?: string | undefined;
      limit: number;
    },
  ): Promise<RateHistory> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const branchId = query.branchId ?? null;
      if (branchId !== null) {
        await this.#branch(tx, branchId);
        this.#holdsHere(who, branchId);
      }
      const { base } = await billingValues(tx, scope.tenantId);
      const where = { base, currency: query.currency, branchId };
      const offset = Number.parseInt(query.cursor ?? '0', 10);
      const { rows, total } = await historyPage(tx, where, { offset, limit: query.limit });
      const latest = await latestInScope(tx, { ...where, at: this.clock.now() });
      const current = latest && !latest.endsBranchOverride ? latest : null;
      const wire = await toWire(tx, current ? [...rows, current] : rows);
      const end = offset + rows.length;
      return {
        items: wire.slice(0, rows.length),
        nextCursor: end < total ? String(end) : null,
        total,
        current: current ? (wire.at(-1) ?? null) : null,
      };
    });
  }

  enter(who: Who, body: EnterRateRequest, requestId: string): Promise<EnterRateResult> {
    return this.tenants.run(who.scope, async (tx) => {
      const { scope } = who;
      // One entry at a time in the clinic, and no base change in between (it takes the same
      // lock): the settings and the previous rate read below are the ones this row follows.
      await lockSetup(tx, scope.tenantId);
      const values = await billingValues(tx, scope.tenantId);
      const branches = await activeBranches(tx);
      const branchId = body.branchId ?? null;
      const target = branchId === null ? null : await this.#branch(tx, branchId);
      if (target) this.#holdsHere(who, target.id);
      if (body.currency === values.base) throw invalid('body.currency', 'base_currency');
      if (target) {
        const enabled = (await enabledByBranch(tx, [target.id])).get(target.id) ?? [];
        if (!enabled.includes(body.currency)) throw invalid('body.currency', 'currency_off');
      }
      const zoneOf = target ?? branches.find((b) => b.id === scope.branchId) ?? branches[0];
      const now = this.clock.now();
      const day = branchDay(zoneOf?.timeZone ?? 'Asia/Damascus', this.clock);
      const effectiveAt = this.#effectiveAt(body.effectiveAt, now, day.end);
      const where = { base: values.base, currency: body.currency, branchId };
      const row = body.endsBranchOverride
        ? await this.#endRow(tx, { ...where, at: now })
        : await this.#rateRow(tx, body, { ...where, at: effectiveAt }, values.confirmChangePct);
      const [inserted] = await tx
        .insert(exchangeRate)
        .values({
          tenantId: scope.tenantId,
          branchId,
          currency: body.currency,
          baseCurrency: values.base,
          effectiveAt,
          note: body.note ?? null,
          createdBy: scope.userId,
          createdAt: now,
          receive: row.receive,
          give: row.give,
          changePct: row.changePct,
          reason: row.reason,
          endsBranchOverride: row.endsBranchOverride,
        })
        .returning();
      if (!inserted) throw new Error('rate not written');
      await tx.insert(auditEvent).values({
        tenantId: scope.tenantId,
        actorId: scope.userId,
        targetId: inserted.id,
        event: 'billing.rate_entered',
        requestId,
        data: {
          currency: body.currency,
          scope: body.scope,
          ...(branchId ? { branchId } : {}),
          split: row.receive !== null && row.receive !== row.give,
          largeChange: row.largeChange,
          endsBranchOverride: row.endsBranchOverride,
        },
      });
      // The clinic's own count of rates (never the identity shared by every clinic).
      const [counted] = await tx.select({ n: count() }).from(exchangeRate);
      const version = counted?.n ?? 0;
      const reached = target ? [target] : branches;
      for (const b of reached) {
        await signal(tx, scope.tenantId, b.id, { kind: 'billing.rates', version });
      }
      const [rate] = await toWire(tx, [{ ...this.#asRow(inserted), record: inserted }]);
      if (!rate) throw new Error('rate not read back');
      const shown = target ?? branches.find((b) => b.id === scope.branchId) ?? null;
      return {
        rate,
        now: shown ? await this.#ratesNow(tx, scope.tenantId, shown) : null,
      };
    });
  }

  /**
   * The bound of a payment's own rate (criterion 8), for A-06-06 inside its own request: the rate
   * in force in the branch, or the last before today when there is none today, within the
   * clinic's maximum (400 `override_out_of_bound` with `maxPct`). The caller checks
   * `billing.rates.override` and audits both rates.
   */
  async checkOverride(
    tx: Tx,
    input: { tenantId: string; branchId: string; currency: Currency; rate: string },
  ): Promise<{ reference: string; maxPct: string }> {
    if (!isRateText(input.rate)) throw invalid('body.tenders.override.rate', 'rate');
    const branch = await this.#branch(tx, input.branchId);
    const values = await billingValues(tx, input.tenantId);
    const day = branchDay(branch.timeZone, this.clock);
    const rows = await rowsForBranch(tx, values.base, branch.id, day.start);
    const chosen = chooseRate(rows, {
      currency: input.currency,
      branchId: branch.id,
      now: this.clock.now(),
      dayStart: day.start,
      staleHours: values.staleHours,
    });
    const verdict = overrideVerdict(chosen, input.rate, values.overrideMaxPct);
    if (!verdict.ok || verdict.reference === null) {
      throw invalid('body.tenders.override.rate', 'override_out_of_bound', {
        maxPct: values.overrideMaxPct,
      });
    }
    return { reference: verdict.reference, maxPct: values.overrideMaxPct };
  }

  /** Today's rates in `branchId` (A-06-06: the fresh rates of `rates_changed`). */
  async nowIn(tx: Tx, tenantId: string, branchId: string): Promise<RatesNow> {
    return this.#ratesNow(tx, tenantId, await this.#branch(tx, branchId));
  }

  async #ratesNow(
    tx: Tx,
    tenantId: string,
    branch: { id: string; timeZone: string },
  ): Promise<RatesNow> {
    const values = await billingValues(tx, tenantId);
    const enabled = (await enabledByBranch(tx, [branch.id])).get(branch.id) ?? [];
    return ratesNow(tx, {
      branchId: branch.id,
      zone: branch.timeZone,
      enabled,
      values,
      now: this.clock.now(),
      day: branchDay(branch.timeZone, this.clock),
    });
  }

  /** 403 `branch_not_held` unless the member holds `billing.rates.manage` in `branchId`. */
  #holdsHere(who: Who, branchId: string): void {
    if (!who.permissions.holdsIn(who.principal, 'billing.rates.manage', branchId)) {
      throw new ApiError(403, 'branch_not_held');
    }
  }

  async #branch(tx: Tx, branchId: string): Promise<{ id: string; timeZone: string }> {
    const branch = (await activeBranches(tx)).find((b) => b.id === branchId);
    if (!branch) throw new NotFoundException();
    return branch;
  }

  /** Now, or a time later in the branch day (400 `not_today` otherwise). */
  #effectiveAt(text: string | undefined, now: Date, dayEnd: Date): Date {
    if (text === undefined) return now;
    const at = new Date(text);
    if (at.getTime() < now.getTime() - NOW_TOLERANCE_MS || at.getTime() >= dayEnd.getTime()) {
      throw invalid('body.effectiveAt', 'not_today');
    }
    return at.getTime() < now.getTime() ? now : at;
  }

  /** The end of the branch's rate in force now (409 `no_branch_override` when none is). */
  async #endRow(tx: Tx, where: Scope & { at: Date }): Promise<NewRow> {
    const inForce = await latestInScope(tx, where);
    if (inForce === null || inForce.endsBranchOverride) {
      throw new ApiError(409, 'no_branch_override');
    }
    return {
      receive: null,
      give: null,
      changePct: null,
      reason: null,
      endsBranchOverride: true,
      largeChange: false,
    };
  }

  /**
   * A new rate measured against the rate it follows: the scope's rate in force at its effective
   * time (never one scheduled later). A branch with no rate of its own then (none yet, or ended)
   * is measured against the clinic's, with no change of its own (`changePct` null).
   */
  async #rateRow(
    tx: Tx,
    body: EnterRateRequest,
    where: Scope & { at: Date },
    confirmPct: string,
  ): Promise<NewRow> {
    const receive = dec(body.receive ?? '0').toString();
    const give = dec(body.give ?? receive).toString();
    if (dec(give).greaterThan(dec(receive))) throw invalid('body.give', 'give_above_receive');
    const inScope = await latestInScope(tx, where);
    const own = inScope !== null && !inScope.endsBranchOverride ? inScope : null;
    const previous =
      own ??
      (where.branchId === null
        ? null
        : await latestInScope(tx, { ...where, branchId: null }, true));
    const pair =
      previous?.receive && previous.give
        ? { receive: previous.receive, give: previous.give }
        : null;
    const verdict = checkEntry({
      previous: pair,
      receive,
      give,
      confirmPct,
      confirmed: body.confirmLargeChange === true,
    });
    if (verdict.verdict === 'old_pound') {
      throw invalid('body.receive', 'old_pound', { previous: previous?.receive ?? undefined });
    }
    if (verdict.verdict === 'large_change') {
      const error = new ApiError(409, 'large_change');
      error.figures = { changePct: verdict.changePct ?? '0.00', confirmPct };
      throw error;
    }
    // Only a change over the limit keeps its reason and is audited as large.
    const largeChange = pair !== null && overLimit(pair, { receive, give }, confirmPct);
    return {
      receive,
      give,
      changePct: own === null ? null : verdict.changePct,
      reason: largeChange ? (body.reason ?? null) : null,
      endsBranchOverride: false,
      largeChange,
    };
  }

  #asRow(record: typeof exchangeRate.$inferSelect): Omit<StoredRate, 'record'> {
    return {
      id: record.id,
      currency: record.currency,
      branchId: record.branchId,
      receive: record.receive === null ? null : dec(record.receive).toString(),
      give: record.give === null ? null : dec(record.give).toString(),
      effectiveAt: record.effectiveAt,
      createdAt: record.createdAt,
      endsBranchOverride: record.endsBranchOverride,
    };
  }
}
