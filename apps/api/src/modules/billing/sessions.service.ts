// Cash sessions, the cashier's side (spec A-06 criteria 22, 23, 46; slice A-06-05; contract rows
// «صندوقي» My session, Open with a float, Expense, Safe deposit and float adjustment):
// * `mine`: the own session in the branch that is not closed, or today's closed one, with its
//   movements (blind before the count), and the last close (improvement 17);
// * `open`: one session per member and branch (an advisory lock keeps two concurrent opens to one;
//   409 `session_already_open`, or `previous_not_closed` with the session's id when it is past its
//   day); a float per enabled currency of the branch, a currency left out opening at zero;
// * expenses, safe deposits and float adjustments: movements of the own open session per
//   currency, once per `commandId`; taking out more than the drawer holds answers 409
//   `exceeds_drawer`, never the figure.
// The first cash movement locks the base currency (criterion 3). Every change raises the version
// and writes the `billing.session` signal; the open writes an audit row (codes and ids only).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ExpenseRequest,
  FloatAdjustmentRequest,
  MySession,
  OpenSessionRequest,
  SafeDepositRequest,
  Session,
  SessionExpenseResult,
} from '@shifa/contracts';
import {
  type CashMovementKindName,
  cashMovement,
  cashSession,
  cashSessionCurrency,
  expenseCategory,
  type Tx,
} from '@shifa/db';
import { CURRENCIES, type Currency } from '@shifa/money';
import { eq, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { memberOfUser, todayIn } from '../scheduling/index.ts';
import { attachPhoto } from './expense-photos.ts';
import { invalid, keepCommand, replayOf } from './invoices-writes.ts';
import {
  activeBranch,
  assertCashier,
  modeFor,
  ownSession,
  viewFor,
  type Who,
} from './session-access.ts';
import {
  expectedCash,
  factsOf,
  lastClosed,
  money,
  movementView,
  movementViews,
  type SessionRow,
  sessionPastDay,
  unclosedSession,
  zoneOf,
} from './sessions-store.ts';
import {
  auditSession,
  deviceLabelOf,
  markFirstPosting,
  saveSession,
  signalSession,
} from './sessions-writes.ts';
import { enabledByBranch, lockSetup, nameOfUser } from './settings-store.ts';

interface MovementInput {
  kind: Extract<CashMovementKindName, 'expense' | 'safe_deposit' | 'float_adjustment'>;
  currency: Currency;
  /** Signed by the effect on the drawer. */
  amountMinor: bigint;
  categoryId: string | null;
  note: string | null;
}

@Injectable()
export class BillingSessionsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(StoredFiles) private readonly files: StoredFiles,
  ) {}

  mine(who: Who, branchId: string): Promise<MySession> {
    return this.tenants.run(who.scope, async (tx) => {
      const { timeZone } = await activeBranch(tx, branchId);
      assertCashier(who, branchId);
      const me = await memberOfUser(tx, who.scope.userId);
      if (me === null) return { session: null, movements: [], lastClose: null };
      const last = await lastClosed(tx, me, branchId);
      const today = todayIn(timeZone, this.clock);
      const lastAt = last?.closedAt ?? null;
      const closedToday =
        lastAt && todayIn(timeZone, { now: () => lastAt }) === today ? last : null;
      const row = (await unclosedSession(tx, me, branchId)) ?? closedToday;
      let lastClose: MySession['lastClose'] = null;
      if (last?.closedAt) {
        const facts = (await factsOf(tx, [last.id])).get(last.id);
        lastClose = {
          sessionId: last.id,
          at: last.closedAt.toISOString(),
          counted: (facts?.currencies ?? []).map((c) => money(c.currency, c.countedMinor ?? 0n)),
        };
      }
      if (!row) return { session: null, movements: [], lastClose };
      const mode = modeFor(who, me, row);
      return {
        session: await this.#view(tx, who, me, row),
        movements: await movementViews(tx, row.id, mode),
        lastClose,
      };
    });
  }

  open(who: Who, body: OpenSessionRequest, requestId: string): Promise<Session> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const { timeZone } = await activeBranch(tx, body.branchId);
      assertCashier(who, body.branchId);
      const me = await memberOfUser(tx, scope.userId);
      if (me === null) throw new ApiError(403, 'forbidden');
      // The settings row lock orders this open after (or before) a save turning a currency off.
      await lockSetup(tx, scope.tenantId);
      const enabled = (await enabledByBranch(tx, [body.branchId])).get(body.branchId) ?? [];
      const floats = new Map<Currency, bigint>();
      body.float.forEach((f, i) => {
        if (floats.has(f.currency))
          throw invalid(`body.float.${String(i)}.currency`, 'count_currency');
        if (!enabled.includes(f.currency)) {
          throw invalid(`body.float.${String(i)}.currency`, 'currency_off');
        }
        floats.set(f.currency, BigInt(f.minor));
      });
      // One open at a time per member and branch: the second waits, then sees the first.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`cash_session:${scope.tenantId}:${me}:${body.branchId}`}, 0))`,
      );
      const existing = await unclosedSession(tx, me, body.branchId);
      if (existing) {
        if (sessionPastDay(existing, timeZone, this.clock)) {
          const error = new ApiError(409, 'previous_not_closed');
          error.figures = { sessionId: existing.id };
          throw error;
        }
        throw new ApiError(409, 'session_already_open');
      }
      const at = this.clock.now();
      const [row] = await tx
        .insert(cashSession)
        .values({
          tenantId: scope.tenantId,
          branchId: body.branchId,
          memberId: me,
          deviceLabel: await deviceLabelOf(tx, who.principal.sessionId),
          branchDay: todayIn(timeZone, this.clock),
          openedAt: at,
          openedBy: scope.userId,
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('cash session not written');
      const currencies = CURRENCIES.filter((c) => enabled.includes(c));
      await tx.insert(cashSessionCurrency).values(
        currencies.map((currency) => ({
          tenantId: scope.tenantId,
          sessionId: row.id,
          currency,
          floatMinor: floats.get(currency) ?? 0n,
        })),
      );
      await auditSession(tx, scope, {
        requestId,
        sessionId: row.id,
        event: 'billing.session_opened',
        data: { branchId: row.branchId, currencies: [...currencies] },
      });
      await signalSession(tx, row);
      return this.#view(tx, who, me, row);
    });
  }

  expense(
    who: Who,
    id: string,
    body: ExpenseRequest,
    requestId: string,
  ): Promise<SessionExpenseResult> {
    const { photoFileId } = body;
    const photo = photoFileId === undefined ? undefined : { fileId: photoFileId, requestId };
    const input = async (tx: Tx): Promise<MovementInput> => {
      const [category] = await tx
        .select({ archivedAt: expenseCategory.archivedAt })
        .from(expenseCategory)
        .where(eq(expenseCategory.id, body.categoryId));
      if (!category) throw new NotFoundException();
      if (category.archivedAt !== null) throw invalid('body.categoryId', 'archived_category');
      return {
        kind: 'expense',
        currency: body.currency,
        amountMinor: -BigInt(body.amount),
        categoryId: body.categoryId,
        note: body.note ?? null,
      };
    };
    return this.#move(who, id, { ...body, kind: 'expense' }, input, photo);
  }

  async safeDeposit(who: Who, id: string, body: SafeDepositRequest): Promise<Session> {
    const { session } = await this.#move(who, id, { ...body, kind: 'safe_deposit' }, () =>
      Promise.resolve({
        kind: 'safe_deposit' as const,
        currency: body.currency,
        amountMinor: -BigInt(body.amount),
        categoryId: null,
        note: body.note ?? null,
      }),
    );
    return session;
  }

  async floatAdjustment(who: Who, id: string, body: FloatAdjustmentRequest): Promise<Session> {
    const { session } = await this.#move(who, id, { ...body, kind: 'float_adjustment' }, () =>
      Promise.resolve({
        kind: 'float_adjustment' as const,
        currency: body.currency,
        amountMinor: BigInt(body.amount),
        categoryId: null,
        note: body.note,
      }),
    );
    return session;
  }

  /**
   * A movement of the own open session, checked against what the drawer holds, or the one its
   * command already wrote (audit BIL-3), whatever became of the session since.
   */
  #move(
    who: Who,
    id: string,
    command: { commandId: string; deviceTime: string; kind: MovementInput['kind'] },
    input: (tx: Tx) => Promise<MovementInput>,
    photo?: { fileId: string; requestId: string },
  ): Promise<SessionExpenseResult> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      // The session is locked first: a repeat sent beside the first waits, then finds its movement.
      const { row, me } = await (await ownSession(tx, who))(id);
      const { commandId, deviceTime, kind } = command;
      const held = await replayOf(tx, scope, commandId, kind);
      if (held !== null) return this.#written(tx, who, me, row, held);
      const zone = await zoneOf(tx, row.branchId);
      if (row.state !== 'open' || sessionPastDay(row, zone, this.clock)) {
        throw new ApiError(409, 'session_not_open');
      }
      const m = await input(tx);
      const expected = await expectedCash(tx, row.id);
      const holds = expected.get(m.currency);
      if (holds === undefined) throw invalid('body.currency', 'currency_off');
      if (holds + m.amountMinor < 0n) throw new ApiError(409, 'exceeds_drawer');
      const at = this.clock.now();
      const [written] = await tx
        .insert(cashMovement)
        .values({
          tenantId: scope.tenantId,
          sessionId: row.id,
          kind: m.kind,
          currency: m.currency,
          amountMinor: m.amountMinor,
          expenseCategoryId: m.categoryId,
          note: m.note,
          createdBy: scope.userId,
          createdAt: at,
        })
        .returning();
      if (!written) throw new Error('cash movement not written');
      await keepCommand(tx, scope, { commandId, deviceTime, kind, targetId: written.id });
      // A photo that is not there to take never blocks the expense (A-07 criterion 57).
      const attached =
        photo !== undefined &&
        (await attachPhoto(tx, scope, this.files, { movement: written, at, ...photo }));
      await markFirstPosting(tx, scope.tenantId, at);
      const saved = await saveSession(tx, row, at, {});
      const mode = modeFor(who, me, saved);
      return {
        session: await this.#view(tx, who, me, saved),
        movement: movementView(
          written,
          mode,
          await nameOfUser(tx, scope.userId),
          attached ? photo.fileId : null,
        ),
      };
    });
  }

  /** The movement a repeated command wrote, and its session as it is now. */
  async #written(
    tx: Tx,
    who: Who,
    me: string,
    row: SessionRow,
    movementId: string,
  ): Promise<SessionExpenseResult> {
    const all = await movementViews(tx, row.id, modeFor(who, me, row));
    const movement = all.find((m) => m.id === movementId);
    // Written in another session of theirs: another write's id.
    if (!movement) throw new ApiError(409, 'command_id_taken');
    return { session: await this.#view(tx, who, me, row), movement };
  }

  #view(tx: Tx, who: Who, me: string | null, row: SessionRow): Promise<Session> {
    return viewFor(tx, who, me, row, this.clock);
  }
}
