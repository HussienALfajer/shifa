// Isolation cases of the A-06-05 cash session tables: `cash_session` (closed, never deleted: the
// runner expects every DELETE refused by privileges), `cash_session_currency` (the float and the
// count, never deleted) and `cash_movement` (append-only). The same ids in both clinics: unique
// within a clinic only. Each child table's case writes its parents in prepare().
import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import { cashMovement, cashSession, cashSessionCurrency } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const ACTOR = fixtureId('isolation cash session author');
export const SESSION = fixtureId('isolation cash session');
const MOVEMENT = fixtureId('isolation cash movement');
const DAY = '2026-12-14';

const sessionRow = (tenantId: string) => ({
  tenantId,
  id: SESSION,
  branchId: parentsOf(tenantId).branch,
  memberId: parentsOf(tenantId).membership,
  branchDay: DAY,
  openedAt: new Date('2026-12-14T06:00:00Z'),
  openedBy: ACTOR,
});

async function prepareParents(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
}

export async function prepareCashSession(ctx: PrepareContext): Promise<void> {
  await prepareParents(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(cashSession).values(sessionRow(tenantId)));
  }
}

export const cashSessionCase = defineIsolationCase({
  table: 'cash_session',
  prepare: prepareParents,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(cashSession).values(sessionRow(tenantId));
  },
  paths: {
    'a session by id': (tx) => tx.select().from(cashSession).where(eq(cashSession.id, SESSION)),
    'the member’s session in a branch that is not closed': (tx) =>
      tx
        .select()
        .from(cashSession)
        .where(and(eq(cashSession.branchDay, DAY), ne(cashSession.state, 'closed'))),
    'a branch day’s sessions': (tx) =>
      tx
        .select()
        .from(cashSession)
        .where(eq(cashSession.branchDay, DAY))
        .orderBy(asc(cashSession.openedAt)),
    'the open sessions holding currencies (settings)': (tx) =>
      tx.select().from(cashSession).where(ne(cashSession.state, 'closed')),
  },
});

export const cashSessionCurrencyCase = defineIsolationCase({
  table: 'cash_session_currency',
  prepare: prepareCashSession,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(cashSessionCurrency)
      .values({ tenantId, sessionId: SESSION, currency: 'SYP', floatMinor: 500000n });
  },
  paths: {
    'a session’s currencies': (tx) =>
      tx
        .select()
        .from(cashSessionCurrency)
        .where(inArray(cashSessionCurrency.sessionId, [SESSION])),
  },
});

export const cashMovementCase = defineIsolationCase({
  table: 'cash_movement',
  prepare: prepareCashSession,
  seed: async (tx, tenantId) => {
    await tx.insert(cashMovement).values({
      tenantId,
      id: MOVEMENT,
      sessionId: SESSION,
      kind: 'safe_deposit',
      currency: 'SYP',
      amountMinor: -100000n,
      createdBy: ACTOR,
    });
  },
  paths: {
    'a session’s movements, oldest first': (tx) =>
      tx
        .select()
        .from(cashMovement)
        .where(inArray(cashMovement.sessionId, [SESSION]))
        .orderBy(asc(cashMovement.createdAt), asc(cashMovement.id)),
    'the movements of a category (use count)': (tx) =>
      tx.select().from(cashMovement).where(eq(cashMovement.kind, 'safe_deposit')),
  },
});
