// Paying the doctors (spec A-12 criteria 20–22; A-12-01 gaps 7–10; slice A-12-03): what a payment
// would be, the payment, and the opposite one that undoes it.
// * At today's give rate, in the currency's cash unit (dollars exactly), never above what is left;
//   the payment that leaves less than the unit can pay closes the statement, and the rest is its
//   `fraction` («التقريب وفرق الصرف»).
// * From the payer's own open drawer, as a movement `doctor_payout`, or outside it with a note.
// * Nobody pays themselves, an owner apart (403 `own_statement`), nor undoes their own payment.
// * Payments are never changed or deleted. All of it under the doctor's lock (`lockDoctor`), with
//   the statement's version, so two payments at once cannot pay the same money twice.
// Logs and audit rows carry ids and codes only, never an amount or a note.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  PayoutPreview,
  PayoutPreviewRequest,
  PayoutRequest,
  PayoutSource,
  ReversePayoutRequest,
  Statement,
} from '@shifa/contracts';
import { auditEvent, doctorPayout, doctorStatement, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  drawerFor,
  heldIn,
  type PayoutMoney,
  payoutMoney,
  seesHeld,
  writePayoutMovement,
} from '../billing/index.ts';
import { money } from './report-parts.ts';
import { PLAIN, withinTime } from './report-reads.ts';
import type { Who } from './report-scope.ts';
import type { BuiltStatement, Ledger } from './statement-build.ts';
import { inUnits, type PayoutParts, payoutParts, underUnit } from './statement-math.ts';
import { isOwnUnpaid, type Reader, remainingOf, statementOf, versionOf } from './statement-view.ts';
import {
  builtOf,
  freshStatement,
  lockDoctor,
  openLedger,
  readerOf,
  refusal,
} from './statements.service.ts';

type Session = Awaited<ReturnType<typeof drawerFor>>;
type DoctorPayout = typeof doctorPayout.$inferSelect;

interface Asked {
  source: PayoutSource;
  currency: Currency;
  /** Minor units; null: all that is left. */
  amount: bigint | null;
}

interface Plan {
  session: Session | null;
  holds: bigint | null;
  /** The payer may be told `holds`; one who counts the drawer blind may not. */
  tells: boolean;
  at: PayoutMoney;
}

const ownStatement = () => new ApiError(403, 'own_statement');
/**
 * Every answer here is the statement, so paying needs the right to read it too: a member who was
 * only switched on for `commissions.pay` would else read another doctor's month (criterion 22).
 */
const mayRead = ({ permissions, principal }: Who): void => {
  if (!permissions.holds(principal, 'commissions.view')) throw new ApiError(403, 'forbidden');
};
/** An amount the currency's notes cannot make. */
const noNotes = () =>
  new RequestValidationError([{ path: 'body.amount', code: 'custom', reason: 'cash_unit' }]);

@Injectable()
export class PayoutsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  preview(
    who: Who,
    memberId: string,
    month: string,
    body: PayoutPreviewRequest,
  ): Promise<PayoutPreview> {
    return this.#run(who, async (tx) => {
      const { l, s } = await this.#approved(tx, who, memberId, month);
      const asked = { ...body, amount: body.amount === undefined ? null : BigInt(body.amount) };
      const plan = await this.#plan(tx, who, asked, false);
      const parts = this.#parts(s, plan, asked.amount);
      this.#covered(plan, asked, parts);
      return previewOf(l, s, plan, asked, parts);
    });
  }

  pay(
    who: Who,
    memberId: string,
    month: string,
    body: PayoutRequest,
    requestId: string,
  ): Promise<Statement> {
    return this.#run(who, async (tx) => {
      await lockDoctor(tx, who, memberId);
      const { l, r, s } = await this.#approved(tx, who, memberId, month);
      const { frozen } = s;
      const same = {
        statementId: frozen.id,
        source: body.source,
        currency: body.currency,
        amountMinor: BigInt(body.amount),
      };
      if (await this.#replayed(tx, who, body.commandId, same)) {
        return freshStatement(tx, l, r, memberId, month);
      }
      if (versionOf(s) !== body.expectVersion) {
        throw refusal('stale', { statement: await statementOf(tx, l, r, s) });
      }
      const asked = { ...body, amount: BigInt(body.amount) };
      const plan = await this.#plan(tx, who, asked, true);
      if (plan.at.rateId !== body.rateId) {
        const left = remainingOf(s);
        const parts =
          payoutParts({ ...plan.at, left, amount: asked.amount }) ?? this.#parts(s, plan, null);
        throw refusal('rate_changed', { payoutPreview: previewOf(l, s, plan, asked, parts) });
      }
      if (!inUnits(asked.amount, plan.at.unit)) throw noNotes();
      const parts = this.#parts(s, plan, asked.amount);
      this.#covered(plan, asked, parts);
      const at = this.clock.now();
      const id = await this.#write(tx, who, plan.session, at, {
        statementId: frozen.id,
        source: body.source,
        currency: body.currency,
        amountMinor: parts.rounded,
        rateId: plan.at.rateId,
        rate: plan.at.rate,
        baseEquivalentMinor: parts.base,
        fractionMinor: parts.fraction,
        note: body.note ?? null,
        reversesId: null,
        commandId: body.commandId,
      });
      await tx.insert(auditEvent).values({
        tenantId: who.scope.tenantId,
        actorId: who.scope.userId,
        targetId: id,
        event: 'commission.payout_made',
        requestId,
        data: { memberId, month, source: body.source, currency: body.currency },
      });
      return freshStatement(tx, l, r, memberId, month);
    });
  }

  reverse(
    who: Who,
    payoutId: string,
    body: ReversePayoutRequest,
    requestId: string,
  ): Promise<Statement> {
    return this.#run(who, async (tx) => {
      const [found] = await tx
        .select({ memberId: doctorStatement.memberId, month: doctorStatement.month })
        .from(doctorPayout)
        .innerJoin(doctorStatement, eq(doctorStatement.id, doctorPayout.statementId))
        .where(eq(doctorPayout.id, payoutId));
      if (!found) throw new NotFoundException();
      const { memberId, month } = found;
      await lockDoctor(tx, who, memberId);
      const { l, r } = await this.#approved(tx, who, memberId, month);
      const again = { reversesId: payoutId };
      if (await this.#replayed(tx, who, body.commandId, again)) {
        return freshStatement(tx, l, r, memberId, month);
      }
      const [paid] = await tx.select().from(doctorPayout).where(eq(doctorPayout.id, payoutId));
      const [undone] = await tx
        .select({ id: doctorPayout.id })
        .from(doctorPayout)
        .where(eq(doctorPayout.reversesId, payoutId));
      if (!paid || undone || paid.reversesId !== null) throw new ApiError(409, 'already_reversed');
      const session =
        paid.source === 'drawer' ? await drawerFor(tx, who, this.clock, { lock: true }) : null;
      // The drawer it goes back to takes the currency.
      if (session) await heldIn(tx, session, paid.currency);
      const at = this.clock.now();
      const id = await this.#write(tx, who, session, at, {
        statementId: paid.statementId,
        source: paid.source,
        currency: paid.currency,
        amountMinor: -paid.amountMinor,
        rateId: paid.rateId,
        rate: paid.rate,
        baseEquivalentMinor: -paid.baseEquivalentMinor,
        fractionMinor: -paid.fractionMinor,
        note: body.reason,
        reversesId: paid.id,
        commandId: body.commandId,
      });
      await tx.insert(auditEvent).values({
        tenantId: who.scope.tenantId,
        actorId: who.scope.userId,
        targetId: id,
        event: 'commission.payout_reversed',
        requestId,
        data: { memberId, month, payoutId, source: paid.source, currency: paid.currency },
      });
      return freshStatement(tx, l, r, memberId, month);
    });
  }

  #run<T>(who: Who, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return withinTime(() =>
      this.tenants.run(who.scope, async (tx) => {
        await tx.execute(PLAIN);
        return fn(tx);
      }),
    );
  }

  /** The approved statement a payment is about; 409 `not_approved`, 403 `own_statement`. */
  async #approved(
    tx: Tx,
    who: Who,
    memberId: string,
    month: string,
  ): Promise<{
    l: Ledger;
    r: Reader;
    s: BuiltStatement & { frozen: NonNullable<BuiltStatement['frozen']> };
  }> {
    const r = await readerOf(tx, who);
    if (isOwnUnpaid(r, memberId)) throw ownStatement();
    mayRead(who);
    const l = await openLedger(tx, who, this.clock);
    const s = await builtOf(tx, l, memberId, month);
    const { frozen } = s;
    if (frozen === null) throw new ApiError(409, 'not_approved');
    return { l, r, s: { ...s, frozen } };
  }

  /** Whether the command was done before; 409 `command_id_taken` when it was another one. */
  async #replayed(
    tx: Tx,
    who: Who,
    commandId: string,
    same:
      | Pick<DoctorPayout, 'statementId' | 'source' | 'currency' | 'amountMinor'>
      | { reversesId: string },
  ): Promise<boolean> {
    const [held] = await tx
      .select()
      .from(doctorPayout)
      .where(eq(doctorPayout.commandId, commandId));
    if (!held) return false;
    const again =
      'reversesId' in same
        ? held.reversesId === same.reversesId
        : held.reversesId === null &&
          held.statementId === same.statementId &&
          held.source === same.source &&
          held.currency === same.currency &&
          held.amountMinor === same.amountMinor;
    if (!again || held.createdBy !== who.scope.userId) throw new ApiError(409, 'command_id_taken');
    return true;
  }

  async #plan(tx: Tx, who: Who, asked: Asked, lock: boolean): Promise<Plan> {
    const { currency, source } = asked;
    const session = source === 'drawer' ? await drawerFor(tx, who, this.clock, { lock }) : null;
    return {
      session,
      holds: session ? await heldIn(tx, session, currency) : null,
      tells: session !== null && seesHeld(who, session),
      at: await payoutMoney(tx, who, this.clock, {
        currency,
        branchId: session?.branchId ?? null,
      }),
    };
  }

  #parts(s: BuiltStatement, plan: Plan, amount: bigint | null): PayoutParts {
    const asked = { ...plan.at, left: remainingOf(s), amount };
    const parts = payoutParts(asked);
    if (parts) return parts;
    throw underUnit(asked) ? noNotes() : new ApiError(409, 'above_remaining');
  }

  #covered(plan: Plan, { currency }: Asked, { rounded }: PayoutParts): void {
    if (plan.holds !== null && plan.holds < rounded) {
      if (!plan.tells) throw new ApiError(409, 'drawer_short');
      throw refusal('drawer_short', { holds: money(currency, plan.holds) });
    }
  }

  async #write(
    tx: Tx,
    who: Who,
    session: Session | null,
    at: Date,
    row: Omit<
      typeof doctorPayout.$inferInsert,
      'tenantId' | 'sessionId' | 'movementId' | 'createdBy' | 'createdAt'
    >,
  ): Promise<string> {
    const movementId = session
      ? await writePayoutMovement(tx, who, session, {
          currency: row.currency,
          amount: -row.amountMinor,
          at,
        })
      : null;
    const [saved] = await tx
      .insert(doctorPayout)
      .values({
        ...row,
        tenantId: who.scope.tenantId,
        sessionId: session?.id ?? null,
        movementId,
        createdBy: who.scope.userId,
        createdAt: at,
      })
      .returning({ id: doctorPayout.id });
    if (!saved) throw new Error('payout not written');
    return saved.id;
  }
}

function previewOf(
  l: Ledger,
  s: BuiltStatement,
  { at, holds, tells }: Plan,
  { source, currency }: Asked,
  parts: PayoutParts,
): PayoutPreview {
  return {
    source,
    currency,
    rateId: at.rateId,
    rate: at.rate,
    rounded: money(currency, parts.rounded),
    baseEquivalent: money(l.scope.base, parts.base),
    fraction: money(l.scope.base, parts.fraction),
    closes: parts.closes,
    drawerHolds: holds === null || !tells ? null : money(currency, holds),
    version: versionOf(s),
  };
}
