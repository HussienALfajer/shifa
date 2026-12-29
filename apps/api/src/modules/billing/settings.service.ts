// «إعدادات الفوترة» (spec A-06 criteria 1–4, 32, 33, 52; slice A-06-02; contract rows Read, Save,
// Change the base, Expense categories): `billing.setup.manage` (the owner; a support session
// reads). A save names the version it was decided on (409 `stale` with who saved and when); the
// clinic's saves run one at a time (the setup row is locked for the transaction). Rules:
// * a branch keeps at least one currency (400 `last_currency`); a currency its open cash sessions
//   hold cannot be turned off there (gap 55; checked from A-06-05, which opens sessions), nor one
//   an accepted dental treatment is in (B-02-02);
// * the override maximum is at most 10% (400 `override_max_bound`, gap 54); a cash unit is whole
//   minor units up to 1,000 (400 `cash_unit`); a unit change applies from the save (gap 56);
// * expense categories are archived, never deleted, at most 20 (400 `max_categories`, gap 58), an
//   active label unique in the clinic (409 `name_taken` with the label typed);
// * the base changes only through its own route, before the first posting (409 `base_locked`),
//   with a reason kept on its row (gap 57); rates entered against the old base are not converted.
// Audit `billing.settings_changed` (the fields changed and their short values; never a label) and
// `billing.base_changed` (the two codes).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  BILLING_SETTING_RULES,
  type BillingSettings,
  type ChangeBillingBaseRequest,
  type UpdateBillingSettingsRequest,
} from '@shifa/contracts';
import {
  auditEvent,
  billingBaseChange,
  billingSetup,
  currencySetting,
  expenseCategory,
  type Tx,
} from '@shifa/db';
import { CURRENCIES, type Currency, dec, isValidCashUnit } from '@shifa/money';
import { and, eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { BILLING_KEYS, writeClinicValue } from '../settings/index.ts';
import { PLAN_CURRENCIES_PORT, type PlanCurrenciesPort } from './dental-price-list.ts';
import {
  activeBranches,
  billingValues,
  CASH_UNIT_KEYS,
  enabledByBranch,
  expenseCategories,
  lockedCurrencies,
  lockSetup,
  nameOfUser,
  type SetupRow,
  settingsView,
} from './settings-store.ts';

type AuditData = Record<string, string | number | boolean | string[]>;

function invalid(path: string, reason: 'override_max_bound' | 'cash_unit' | 'max_categories') {
  return new RequestValidationError([{ path, code: 'custom', reason }]);
}

@Injectable()
export class BillingSettingsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PLAN_CURRENCIES_PORT) private readonly plans: PlanCurrenciesPort,
  ) {}

  read(scope: RequestScope): Promise<BillingSettings> {
    return this.tenants.run(scope, (tx) => settingsView(tx, scope.tenantId, this.clock.now()));
  }

  update(
    scope: RequestScope,
    body: UpdateBillingSettingsRequest,
    requestId: string,
  ): Promise<BillingSettings> {
    this.#check(body);
    return this.tenants.run(scope, async (tx) => {
      const setup = await this.#begin(tx, scope.tenantId, body.expectVersion);
      const changed: AuditData = {};
      await this.#currencies(tx, scope, body, changed);
      await this.#values(tx, scope, body, changed);
      await this.#categories(tx, scope.tenantId, body, changed);
      if (Object.keys(changed).length > 0) {
        await this.#bump(tx, scope, setup);
        await tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId: scope.tenantId,
          event: 'billing.settings_changed',
          requestId,
          data: changed,
        });
      }
      return settingsView(tx, scope.tenantId, this.clock.now());
    });
  }

  changeBase(
    scope: RequestScope,
    body: ChangeBillingBaseRequest,
    requestId: string,
  ): Promise<BillingSettings> {
    return this.tenants.run(scope, async (tx) => {
      const setup = await this.#begin(tx, scope.tenantId, body.expectVersion);
      if (setup.firstPostingAt) throw ApiError.baseLocked(setup.firstPostingAt);
      const { base } = await billingValues(tx, scope.tenantId);
      if (base !== body.currency) {
        await writeClinicValue(tx, {
          tenantId: scope.tenantId,
          userId: scope.userId,
          key: BILLING_KEYS.base,
          value: body.currency,
        });
        await tx.insert(billingBaseChange).values({
          tenantId: scope.tenantId,
          fromCurrency: base,
          toCurrency: body.currency,
          reason: body.reason,
          changedBy: scope.userId,
          changedAt: this.clock.now(),
        });
        await this.#bump(tx, scope, setup);
        await tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId: scope.tenantId,
          event: 'billing.base_changed',
          requestId,
          data: { from: base, to: body.currency },
        });
      }
      return settingsView(tx, scope.tenantId, this.clock.now());
    });
  }

  /** Rules the contract's schema cannot see on its own (400 before any read). */
  #check(body: UpdateBillingSettingsRequest): void {
    if (
      body.overrideMaxPct !== undefined &&
      dec(body.overrideMaxPct).greaterThan(BILLING_SETTING_RULES.overrideMaxPct)
    ) {
      throw invalid('body.overrideMaxPct', 'override_max_bound');
    }
    for (const [i, u] of (body.cashUnits ?? []).entries()) {
      if (!isValidCashUnit(u.currency, u.unit)) {
        throw invalid(`body.cashUnits.${String(i)}.unit`, 'cash_unit');
      }
    }
  }

  /** Locks the setup row and answers 409 `stale` unless it is still at `expectVersion`. */
  async #begin(tx: Tx, tenantId: string, expectVersion: number): Promise<SetupRow> {
    const setup = await lockSetup(tx, tenantId);
    if (setup.version !== expectVersion) {
      throw ApiError.stale({
        updatedAt: (setup.updatedAt ?? setup.createdAt).toISOString(),
        updatedByName: await nameOfUser(tx, setup.updatedBy),
      });
    }
    return setup;
  }

  async #bump(tx: Tx, scope: RequestScope, setup: SetupRow): Promise<void> {
    await tx
      .update(billingSetup)
      .set({ version: setup.version + 1, updatedBy: scope.userId, updatedAt: this.clock.now() })
      .where(eq(billingSetup.tenantId, scope.tenantId));
  }

  async #currencies(
    tx: Tx,
    scope: RequestScope,
    body: UpdateBillingSettingsRequest,
    changed: AuditData,
  ): Promise<void> {
    if (!body.branches) return;
    const branches = new Set((await activeBranches(tx)).map((b) => b.id));
    if (body.branches.some((b) => !branches.has(b.branchId))) throw new NotFoundException();
    const now = await enabledByBranch(
      tx,
      body.branches.map((b) => b.branchId),
    );
    // A-06-05: a currency held by a session that is not closed cannot be turned off in its
    // branch (gap 55): 409 `currency_in_open_session` with those sessions, before any write.
    const locked = await lockedCurrencies(tx, this.clock.now());
    const holding = new Set<string>();
    for (const b of body.branches) {
      const want = new Set<Currency>(b.enabled);
      for (const [currency, ids] of locked.get(b.branchId) ?? []) {
        if (!want.has(currency)) for (const id of ids) holding.add(id);
      }
    }
    if (holding.size > 0) {
      const error = new ApiError(409, 'currency_in_open_session');
      error.figures = { sessionIds: [...holding] };
      throw error;
    }
    // B-02-02: nor one that a treatment the patient accepted, not done yet, is to be paid in: 409
    // `currency_in_use` with those plans. The setup row is locked, which an answer holds too.
    const off = body.branches.flatMap((b) =>
      (now.get(b.branchId) ?? [])
        .filter((currency) => !b.enabled.includes(currency))
        .map((currency) => ({ branchId: b.branchId, currency })),
    );
    const plans = off.length === 0 ? [] : await this.plans.holding(tx, off);
    if (plans.length > 0) {
      const error = new ApiError(409, 'currency_in_use');
      error.figures = { plans };
      throw error;
    }
    const touched: string[] = [];
    for (const b of body.branches) {
      const want = new Set<Currency>(b.enabled);
      const had = new Set(now.get(b.branchId) ?? []);
      const flips = CURRENCIES.filter((c) => want.has(c) !== had.has(c));
      // A branch sent twice: the later entry is compared with what the earlier one left, so
      // the last entry wins and the branch keeps at least one currency.
      now.set(b.branchId, [...want]);
      for (const currency of flips) {
        const enabled = want.has(currency);
        await tx
          .insert(currencySetting)
          .values({
            tenantId: scope.tenantId,
            branchId: b.branchId,
            currency,
            enabled,
            setBy: scope.userId,
            setAt: this.clock.now(),
          })
          .onConflictDoUpdate({
            target: [currencySetting.tenantId, currencySetting.branchId, currencySetting.currency],
            set: { enabled, setBy: scope.userId, setAt: this.clock.now() },
          });
      }
      if (flips.length > 0) {
        touched.push(`${b.branchId}:${CURRENCIES.filter((c) => want.has(c)).join('+')}`);
      }
    }
    // The audit row is at most 1 KB: the first five branches in full, and how many in all.
    if (touched.length > 0) {
      changed['currencies'] = touched.slice(0, 5);
      changed['currencyBranches'] = touched.length;
    }
  }

  async #values(
    tx: Tx,
    scope: RequestScope,
    body: UpdateBillingSettingsRequest,
    changed: AuditData,
  ): Promise<void> {
    const writes: [string, string, string | number | boolean | undefined][] = [
      ['sypDisplay', BILLING_KEYS.sypDisplay, body.sypDisplay],
      ['staleHours', BILLING_KEYS.staleHours, body.staleHours],
      ['confirmChangePct', BILLING_KEYS.confirmChangePct, canonical(body.confirmChangePct)],
      ['overrideMaxPct', BILLING_KEYS.overrideMaxPct, canonical(body.overrideMaxPct)],
      ['discountLimitPct', BILLING_KEYS.discountLimitPct, canonical(body.discountLimitPct)],
      ['closeThresholdUnits', BILLING_KEYS.closeThresholdUnits, body.closeThresholdUnits],
      ['offerDays', BILLING_KEYS.offerDays, body.offerDays],
      ...(body.cashUnits ?? []).map(
        (u) =>
          [`cashUnit${u.currency}`, CASH_UNIT_KEYS[u.currency], canonical(u.unit)] as [
            string,
            string,
            string | undefined,
          ],
      ),
    ];
    for (const [field, key, value] of writes) {
      if (value === undefined) continue;
      const written = await writeClinicValue(tx, {
        tenantId: scope.tenantId,
        userId: scope.userId,
        key,
        value,
      });
      if (written) changed[field] = value;
    }
  }

  async #categories(
    tx: Tx,
    tenantId: string,
    body: UpdateBillingSettingsRequest,
    changed: AuditData,
  ): Promise<void> {
    const wanted = body.expenseCategories;
    if (!wanted) return;
    const existing = await expenseCategories(tx);
    const byId = new Map(existing.map((c) => [c.id, c]));
    if (wanted.some((c) => c.id !== undefined && !byId.has(c.id))) throw new NotFoundException();
    const kept = existing.filter((c) => !wanted.some((w) => w.id === c.id));
    if (wanted.length + kept.length > BILLING_SETTING_RULES.maxCategories) {
      throw invalid('body.expenseCategories', 'max_categories');
    }
    const active = [
      ...wanted.filter((c) => !c.archived).map((c) => c.label.toLowerCase()),
      ...kept.filter((c) => !c.archived).map((c) => c.label.toLowerCase()),
    ];
    const twice = active.find((label, i) => active.indexOf(label) !== i);
    if (twice !== undefined) {
      const typed = [...wanted, ...kept].find((c) => c.label.toLowerCase() === twice);
      throw ApiError.nameTaken(typed?.label ?? twice);
    }
    let edits = 0;
    const now = this.clock.now();
    // A renamed row first takes its own id as a label, so a swap of labels, or a new row taking a
    // label another row gives up, never meets the unique index half way through the save.
    for (const c of wanted) {
      if (c.id === undefined || byId.get(c.id)?.label === c.label) continue;
      await tx
        .update(expenseCategory)
        .set({ label: c.id })
        .where(and(eq(expenseCategory.tenantId, tenantId), eq(expenseCategory.id, c.id)));
    }
    // Archive first, so a label freed by an archive may be taken by another row of the save.
    const ordered = [...wanted.entries()].sort(
      ([, a], [, b]) => Number(b.archived) - Number(a.archived),
    );
    for (const [position, c] of ordered) {
      if (c.id === undefined) {
        await tx.insert(expenseCategory).values({ tenantId, label: c.label, position });
        edits += 1;
        continue;
      }
      const before = byId.get(c.id);
      const same =
        before?.label === c.label &&
        before.archived === c.archived &&
        existing.indexOf(before) === position;
      if (same) continue;
      await tx
        .update(expenseCategory)
        .set({
          label: c.label,
          position,
          archivedAt: c.archived ? (before?.archived ? undefined : now) : null,
        })
        .where(and(eq(expenseCategory.tenantId, tenantId), eq(expenseCategory.id, c.id)));
      edits += 1;
    }
    for (const [i, c] of kept.entries()) {
      await tx
        .update(expenseCategory)
        .set({ position: wanted.length + i })
        .where(and(eq(expenseCategory.tenantId, tenantId), eq(expenseCategory.id, c.id)));
    }
    if (edits > 0) changed['expenseCategories'] = edits;
  }
}

/** A decimal string without trailing zeros ("10.00" → "10"), as the cascade stores it. */
function canonical(text: string | undefined): string | undefined {
  return text === undefined ? undefined : dec(text).toString();
}
