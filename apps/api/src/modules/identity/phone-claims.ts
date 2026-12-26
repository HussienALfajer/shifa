// Verifying a person's phone at reception (spec A-09 criteria 28, 44; MSG-21; slice A-09-02), the
// half that needs no clinic: a device shows a code for the number it says it holds; reception finds
// it, sees the number and confirms that the person is present. The code is stored as a keyed hash;
// the number is kept readable, because reception checks the person against it, and the row goes 24
// hours after its code expired. The patient app's own route comes with A-11 over createClaim().
import { Inject, Injectable } from '@nestjs/common';
import { PROOF_RULES } from '@shifa/contracts';
import { type AuthDb, phoneClaim, type Tx } from '@shifa/db';
import { and, asc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { newProofCode, typedCode } from './proof-code.ts';
import { ProofKeys } from './proof-keys.ts';
import { AUTH_DB, IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Codes one device may ask for in an hour. */
const PER_DEVICE = 5;

export interface FoundClaim {
  id: string;
  phoneE164: string;
  expiresAt: Date;
}

const unknown = () => new ApiError(404, 'code_unknown');

@Injectable()
export class PhoneClaims {
  readonly #keys: ProofKeys;

  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(IDENTITY_CONFIG) secrets: IdentitySecrets,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    this.#keys = new ProofKeys(secrets.hmacKey);
  }

  /** A code for reception, valid 10 minutes; 429 `rate_limited` past five in an hour. */
  createClaim(input: {
    phoneE164: string;
    /** The device's own secret, never sent back. */
    deviceSecret: string;
  }): Promise<{ claimId: string; code: string; expiresAt: Date }> {
    const now = this.clock.now();
    const deviceHmac = this.#keys.of('device', input.deviceSecret);
    const expiresAt = new Date(now.getTime() + PROOF_RULES.minutes * 60_000);
    return this.authDb.withAuth(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${deviceHmac}, 7310))`);
      await tx.delete(phoneClaim).where(lt(phoneClaim.expiresAt, new Date(now.getTime() - DAY)));
      const asked = await tx
        .select({ at: phoneClaim.createdAt })
        .from(phoneClaim)
        .where(
          and(
            eq(phoneClaim.deviceHmac, deviceHmac),
            gte(phoneClaim.createdAt, new Date(now.getTime() - HOUR)),
          ),
        )
        .orderBy(asc(phoneClaim.createdAt));
      const oldest = asked[asked.length - PER_DEVICE];
      if (oldest) throw new ApiError(429, 'rate_limited', new Date(oldest.at.getTime() + HOUR));
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = newProofCode();
        const [row] = await tx
          .insert(phoneClaim)
          .values({
            codeHmac: this.#keys.of('claim', code),
            deviceHmac,
            phoneE164: input.phoneE164,
            expiresAt,
            createdAt: now,
          })
          .onConflictDoNothing({ target: phoneClaim.codeHmac })
          .returning({ id: phoneClaim.id });
        if (row) return { claimId: row.id, code, expiresAt };
      }
      throw new Error('no free claim code');
    });
  }

  /** The claim behind a code as typed or scanned: 404 `code_unknown`, 410 `code_expired`. */
  async find(input: string): Promise<FoundClaim> {
    const code = typedCode(input);
    if (code === null) throw unknown();
    const [row] = await this.authDb.withAuth((tx) =>
      tx
        .select()
        .from(phoneClaim)
        .where(
          and(eq(phoneClaim.codeHmac, this.#keys.of('claim', code)), isNull(phoneClaim.verifiedAt)),
        ),
    );
    if (!row) throw unknown();
    if (row.expiresAt <= this.clock.now()) throw new ApiError(410, 'code_expired');
    return { id: row.id, phoneE164: row.phoneE164, expiresAt: row.expiresAt };
  }

  /**
   * Reception confirmed: verified once, for the clinic that saw the person: the proof and the session
   * it opens carry `verified_in`, and reach no other clinic's charts (ADR-0069). The same command of
   * that clinic again answers the same; another one 409 `claim_used`.
   */
  confirm(
    claimId: string,
    commandId: string,
    by: { tenantId: string; userId: string },
  ): Promise<{ phoneE164: string; verifiedAt: Date }> {
    const now = this.clock.now();
    return this.authDb.withAuth(async (tx: Tx) => {
      const [row] = await tx
        .select()
        .from(phoneClaim)
        .where(eq(phoneClaim.id, claimId))
        .for('update');
      if (!row) throw unknown();
      if (row.verifiedAt !== null) {
        if (row.commandId !== commandId || row.verifiedIn !== by.tenantId) {
          throw new ApiError(409, 'claim_used');
        }
        return { phoneE164: row.phoneE164, verifiedAt: row.verifiedAt };
      }
      if (row.expiresAt <= now) throw new ApiError(410, 'code_expired');
      await tx
        .update(phoneClaim)
        .set({ verifiedAt: now, commandId, verifiedIn: by.tenantId, verifiedBy: by.userId })
        .where(eq(phoneClaim.id, row.id));
      return { phoneE164: row.phoneE164, verifiedAt: now };
    });
  }
}
