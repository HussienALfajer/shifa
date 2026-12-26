// Whose a patient's account is, by an identity paper (spec A-11b criteria 6, 69, 74; slice A-11b-04): a
// sign-in or a web deletion after three wrong birth years, or an empty account that asks for the one
// another number opened. The device shows a code; reception types the name and birth year of the
// paper and learns only whether they agree. Which accounts are compared is settled when it is asked,
// and an ask that no account stands behind looks the same everywhere. Three that do not agree stop
// every claim on that number until the next day. The names are the account's own, read by whoever
// calls `decide`: this module never sees them.
import { Inject, Injectable } from '@nestjs/common';
import { PATIENT_APP_RULES } from '@shifa/contracts';
import { type AuthDb, patientAccount, patientIdentityClaim, type Tx } from '@shifa/db';
import { and, asc, eq, gt, gte, lt, sql, sum } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { IdentityAudit } from './identity-audit.ts';
import { newProofCode, typedCode } from './proof-code.ts';
import { ProofKeys } from './proof-keys.ts';
import { AUTH_DB, IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Codes asked for one number in an hour. */
const PER_SUBJECT = 10;

export type IdentityClaimRow = typeof patientIdentityClaim.$inferSelect;
/** Whom the claim goes on from: a proof, or the empty account that asks. */
export type ClaimAsker =
  | { purpose: 'sign_in' | 'web_deletion'; proofId: string }
  | { purpose: 'recovery'; requesterId: string };

const unknown = () => new ApiError(404, 'code_unknown');

@Injectable()
export class IdentityClaims {
  readonly #keys: ProofKeys;

  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(IDENTITY_CONFIG) secrets: IdentitySecrets,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {
    this.#keys = new ProofKeys(secrets.hmacKey);
  }

  /** A code for reception; 409 `claim_stopped` after three misses on the number today. */
  create(
    asker: ClaimAsker,
    phoneE164: string,
  ): Promise<{ id: string; code: string; expiresAt: Date }> {
    const now = this.clock.now();
    const subjectKey = this.#keys.of('phone', phoneE164);
    const expiresAt = new Date(now.getTime() + PATIENT_APP_RULES.claimMinutes * MINUTE);
    return this.authDb.withAuth(async (tx) => {
      await lockSubject(tx, subjectKey);
      await tx
        .delete(patientIdentityClaim)
        .where(lt(patientIdentityClaim.expiresAt, new Date(now.getTime() - 2 * DAY)));
      if ((await missesToday(tx, subjectKey, now)) >= PATIENT_APP_RULES.identityTries) {
        throw new ApiError(409, 'claim_stopped');
      }
      const asked = await tx
        .select({ at: patientIdentityClaim.createdAt })
        .from(patientIdentityClaim)
        .where(
          and(
            eq(patientIdentityClaim.subjectKey, subjectKey),
            gte(patientIdentityClaim.createdAt, new Date(now.getTime() - HOUR)),
          ),
        )
        .orderBy(asc(patientIdentityClaim.createdAt));
      const oldest = asked[asked.length - PER_SUBJECT];
      if (oldest) throw new ApiError(429, 'rate_limited', new Date(oldest.at.getTime() + HOUR));
      const requesterId = asker.purpose === 'recovery' ? asker.requesterId : null;
      const found = await accountsOf(tx, phoneE164);
      // Of a sign-in: the account that has the number, not those it opened before another holder.
      const candidates = (asker.purpose === 'recovery' ? found.all : found.current).filter(
        (id) => id !== requesterId,
      );
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = newProofCode();
        const [row] = await tx
          .insert(patientIdentityClaim)
          .values({
            purpose: asker.purpose,
            codeHmac: this.#keys.of('claim', code),
            proofId: asker.purpose === 'recovery' ? null : asker.proofId,
            requesterId,
            subjectKey,
            candidates,
            expiresAt,
            createdAt: now,
          })
          .onConflictDoNothing({ target: patientIdentityClaim.codeHmac })
          .returning({ id: patientIdentityClaim.id });
        if (row) return { id: row.id, code, expiresAt };
      }
      throw new Error('no free identity code');
    });
  }

  /** The claim behind a code reception typed, while it waits; null for no claim of this kind. */
  async find(input: string): Promise<{ id: string; expiresAt: Date } | null> {
    const code = typedCode(input);
    if (code === null) return null;
    const [row] = await this.authDb.withAuth((tx) =>
      tx
        .select()
        .from(patientIdentityClaim)
        .where(
          and(
            eq(patientIdentityClaim.codeHmac, this.#keys.of('claim', code)),
            eq(patientIdentityClaim.state, 'waiting'),
          ),
        ),
    );
    if (!row) return null;
    if (row.expiresAt <= this.clock.now()) throw new ApiError(410, 'code_expired');
    return { id: row.id, expiresAt: row.expiresAt };
  }

  /**
   * What reception read off the paper, compared by `agrees` with each account that may be meant.
   * Agreed only when it is exactly one of them. The same command again answers the same. The claim
   * that this very call agreed to, else null.
   */
  async decide(
    id: string,
    commandId: string,
    by: { tenantId: string; userId: string; requestId: string },
    agrees: (accountId: string) => Promise<boolean>,
  ): Promise<IdentityClaimRow | null> {
    const now = this.clock.now();
    let agreed: IdentityClaimRow | null = null;
    const left = await this.authDb.withAuth(async (tx): Promise<number | null> => {
      const [asked] = await tx
        .select({ subjectKey: patientIdentityClaim.subjectKey })
        .from(patientIdentityClaim)
        .where(eq(patientIdentityClaim.id, id));
      if (!asked) throw unknown();
      await lockSubject(tx, asked.subjectKey);
      const [row] = await tx
        .select()
        .from(patientIdentityClaim)
        .where(eq(patientIdentityClaim.id, id))
        .for('update');
      if (!row) throw unknown();
      const left = async () =>
        Math.max(0, PATIENT_APP_RULES.identityTries - (await missesToday(tx, row.subjectKey, now)));
      if (row.commandId === commandId) return row.subjectId === null ? left() : null;
      if (row.state === 'stopped') throw new ApiError(409, 'claim_stopped');
      if (row.state !== 'waiting') throw unknown();
      if (row.expiresAt <= now) throw new ApiError(410, 'code_expired');
      const same: string[] = [];
      for (const candidate of row.candidates) {
        if (await agrees(candidate)) same.push(candidate);
      }
      const decided = {
        commandId,
        decidedIn: by.tenantId,
        decidedBy: by.userId,
        decidedAt: now,
      };
      const [subjectId] = same;
      if (subjectId !== undefined && same.length === 1) {
        await tx
          .update(patientIdentityClaim)
          .set({ ...decided, state: 'agreed', subjectId })
          .where(eq(patientIdentityClaim.id, row.id));
        await this.audit.record(
          { event: 'auth.patient_identified', data: { for: row.purpose } },
          { actorId: by.userId, targetId: subjectId, requestId: by.requestId },
          tx,
        );
        agreed = { ...row, ...decided, state: 'agreed', subjectId };
        return null;
      }
      await tx
        .update(patientIdentityClaim)
        .set({ ...decided, misses: row.misses + 1 })
        .where(eq(patientIdentityClaim.id, row.id));
      const rest = await left();
      if (rest === 0) {
        await tx
          .update(patientIdentityClaim)
          .set({ state: 'stopped' })
          .where(
            and(
              eq(patientIdentityClaim.subjectKey, row.subjectKey),
              eq(patientIdentityClaim.state, 'waiting'),
            ),
          );
      }
      return rest;
    });
    // Thrown after the commit: the miss is counted.
    if (left !== null) throw ApiError.noMatch(left);
    return agreed;
  }

  /** The newest claim of a proof or of an asking account, in `tx`; null for none. */
  async latest(
    tx: Tx,
    asker: { proofId: string } | { requesterId: string; id: string },
  ): Promise<IdentityClaimRow | null> {
    const rows = await tx
      .select()
      .from(patientIdentityClaim)
      .where(
        'proofId' in asker
          ? eq(patientIdentityClaim.proofId, asker.proofId)
          : and(
              eq(patientIdentityClaim.id, asker.id),
              eq(patientIdentityClaim.requesterId, asker.requesterId),
            ),
      )
      .orderBy(sql`${patientIdentityClaim.createdAt} desc`)
      .limit(1);
    return rows[0] ?? null;
  }

  /** How a claim stands for its asker: `agreed` is for the caller to go on from. */
  stateOf(row: IdentityClaimRow): 'waiting' | 'expired' | 'stopped' | 'agreed' | 'used' {
    if (row.state !== 'waiting') return row.state;
    return row.expiresAt <= this.clock.now() ? 'expired' : 'waiting';
  }

  /** Uses an agreed claim once, in the transaction of what it opens; false when it was used. */
  async use(tx: Tx, id: string): Promise<boolean> {
    const used = await tx
      .update(patientIdentityClaim)
      .set({ state: 'used' })
      .where(and(eq(patientIdentityClaim.id, id), eq(patientIdentityClaim.state, 'agreed')))
      .returning({ id: patientIdentityClaim.id });
    return used.length > 0;
  }
}

/** The clinics that read a paper of the account's since then, and it agreed. */
export async function clinicsThatAgreed(tx: Tx, accountId: string, since: Date): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ decidedIn: patientIdentityClaim.decidedIn })
    .from(patientIdentityClaim)
    .where(
      and(eq(patientIdentityClaim.subjectId, accountId), gt(patientIdentityClaim.decidedAt, since)),
    );
  return rows.flatMap(({ decidedIn }) => (decidedIn === null ? [] : [decidedIn]));
}

const lockSubject = (tx: Tx, subjectKey: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${subjectKey}, 7311))`);

/** Misses on a number since midnight in Damascus. */
async function missesToday(tx: Tx, subjectKey: string, now: Date): Promise<number> {
  const at = now.toISOString();
  const [row] = await tx
    .select({ n: sum(patientIdentityClaim.misses) })
    .from(patientIdentityClaim)
    .where(
      and(
        eq(patientIdentityClaim.subjectKey, subjectKey),
        gte(
          patientIdentityClaim.createdAt,
          sql`date_trunc('day', ${at}::timestamptz at time zone 'Asia/Damascus') at time zone 'Asia/Damascus'`,
        ),
      ),
    );
  return Number(row?.n ?? 0);
}

/** The account a number opens now, and with it those it opened before. */
async function accountsOf(
  tx: Tx,
  phoneE164: string,
): Promise<{ current: string[]; all: string[] }> {
  const [row] = await tx
    .select({ id: patientAccount.id, earlierIds: patientAccount.earlierIds })
    .from(patientAccount)
    .where(eq(patientAccount.phoneE164, phoneE164));
  return row ? { current: [row.id], all: [row.id, ...row.earlierIds] } : { current: [], all: [] };
}
