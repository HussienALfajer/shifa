// Proving that a person owns a phone, without SMS (spec A-09 criteria 24–27, 57; ADR-0036; slice
// A-09-02). One service for every purpose: a device gets a code, valid 10 minutes; the person sends
// it from that phone to the platform's WhatsApp number after the fixed phrase.
// * Starting does the same work for every number and never looks at whose it is, so neither the
//   answer nor its time says whether an account exists. Whose it is, is read when the phone's own
//   message arrives.
// * Limits count the asking device and its network, never the number: a stranger cannot use them to
//   lock anyone out. A sender past its limit is read no further.
// * A message that comes too late, from another phone or from a hidden number proves nothing; only
//   the asking device learns why. The right phone may still send the code after either.
import { Inject, Injectable } from '@nestjs/common';
import {
  DELETION_PHRASE,
  NEW_PHONE_PHRASE,
  PASSWORD_PHRASE,
  type PhoneProof,
  type PhoneProofState,
  PROOF_PHRASE,
  PROOF_RULES,
  type ProofWay,
} from '@shifa/contracts';
import {
  type AuthDb,
  type ProofPurpose,
  phoneClaim,
  phoneProof,
  platformAdmin,
  platformInbound,
  type Tx,
  user,
} from '@shifa/db';
import { and, asc, count, eq, gte, lt, ne, type SQL, sql } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { userIdByPhone } from './accounts.ts';
import { ownsAnyClinic } from './clinic-owner.ts';
import { IdentityAudit, type ProofFailure } from './identity-audit.ts';
import { PlatformNumber } from './platform-number.ts';
import { codeInMessage, newProofCode } from './proof-code.ts';
import { deviceSecretOf, newDeviceSecret, ProofKeys, proofCookieFor } from './proof-keys.ts';
import { AUTH_DB, IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** What the message says before its code: a password is asked for in words of its own (ADR-0061). */
const PHRASES: Record<ProofPurpose, string> = {
  staff_phone: PROOF_PHRASE,
  staff_password: PASSWORD_PHRASE,
  patient_sign_in: PROOF_PHRASE,
  patient_phone: NEW_PHONE_PHRASE,
  patient_deletion: DELETION_PHRASE,
  web_deletion: DELETION_PHRASE,
  // It opens what a sign-in opens, to a phone that is signed in: the same words.
  patient_session: PROOF_PHRASE,
};
const OF_PATIENTS: ReadonlySet<ProofPurpose> = new Set([
  'patient_sign_in',
  'patient_phone',
  'patient_deletion',
  'web_deletion',
  'patient_session',
]);

/**
 * Codes one browser may ask for in an hour, one signed-in person on any device, one network without
 * signing in (strangers on the same address hold up no member), and messages read from one phone.
 */
export const PROOF_LIMITS = {
  perDevice: 5,
  /** Those and the ones for reception: whoever used up the codes still has the way through a clinic. */
  withReception: 10,
  perPerson: 10,
  perNetwork: 30,
  /** A phone company's gateway is one network to many patients. */
  patientsPerNetwork: 100,
  perSender: 20,
} as const;

export type ProofRow = typeof phoneProof.$inferSelect;

export interface ProofRequest {
  requestId: string;
  ip: string;
  /** The proof cookie as sent. */
  cookie: string | undefined;
}

/** A message the platform's number received; its text is read here and kept nowhere. */
export interface ProofMessage {
  /** The event's own identity: a message is handled once. */
  hash: string;
  /** Null when WhatsApp hides the sender's number. */
  phoneE164: string | null;
  text: string | null;
  sentAt: Date;
}

/** When a verified proof may still be used (a password set). */
export const usableUntil = (row: ProofRow): Date =>
  new Date((row.verifiedAt ?? new Date(0)).getTime() + PROOF_RULES.minutes * MINUTE);

@Injectable()
export class PhoneProofs {
  readonly #keys: ProofKeys;

  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(IDENTITY_CONFIG) secrets: IdentitySecrets,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PlatformNumber) private readonly number: PlatformNumber,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {
    this.#keys = new ProofKeys(secrets.hmacKey);
  }

  /** The platform's number, or 503 `verification_down` while nobody would read the code. */
  async #platformPhone(): Promise<string> {
    const phone = await this.number.reachable();
    if (phone === null) throw new ApiError(503, 'verification_down');
    return phone;
  }

  /** A new code for this device; the cookie to set ties the proof to it. */
  async start(
    of: {
      purpose: ProofPurpose;
      phoneE164: string;
      userId: string | null;
      /** At reception: no message is read, so the platform's number is not asked for. */
      way?: ProofWay | undefined;
    },
    request: ProofRequest,
  ): Promise<{ proof: PhoneProof; cookie: string }> {
    const atReception = of.way === 'reception';
    const platformPhone = atReception ? '' : await this.#platformPhone();
    const secret = deviceSecretOf(request.cookie) ?? newDeviceSecret();
    const now = this.clock.now();
    const deviceHmac = this.#keys.of('device', secret);
    const ipHmac = this.#keys.network(request.ip);
    const expiresAt = new Date(now.getTime() + PROOF_RULES.minutes * MINUTE);
    const made = await this.authDb.withAuth(async (tx) => {
      // One person's or network's requests one at a time, so a burst cannot pass the limits.
      const asker = of.userId ?? ipHmac;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${asker}, 7309))`);
      await tx.delete(phoneProof).where(lt(phoneProof.expiresAt, new Date(now.getTime() - DAY)));
      const perDevice = atReception ? PROOF_LIMITS.withReception : PROOF_LIMITS.perDevice;
      await limit(tx, eq(phoneProof.deviceHmac, deviceHmac), perDevice, now);
      if (of.userId === null) {
        // Each purpose apart: patients on a clinic's Wi-Fi hold up no member who lost a password.
        const anonymous = and(eq(phoneProof.ipHmac, ipHmac), eq(phoneProof.purpose, of.purpose));
        const patients = OF_PATIENTS.has(of.purpose);
        const most = patients ? PROOF_LIMITS.patientsPerNetwork : PROOF_LIMITS.perNetwork;
        await limit(tx, anonymous, most, now);
      } else {
        const own = and(eq(phoneProof.userId, of.userId), eq(phoneProof.purpose, of.purpose));
        await limit(tx, own, PROOF_LIMITS.perPerson, now);
      }
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = newProofCode();
        const [row] = await tx
          .insert(phoneProof)
          .values({
            purpose: of.purpose,
            codeHmac: this.#keys.of('code', code),
            deviceHmac,
            phoneHmac: this.#keys.of('phone', of.phoneE164),
            ipHmac,
            userId: of.userId,
            expiresAt,
            createdAt: now,
          })
          .onConflictDoNothing({ target: phoneProof.codeHmac })
          .returning({ id: phoneProof.id });
        if (!row) continue;
        await this.audit.record(
          { event: 'auth.phone_proof_started', data: { purpose: of.purpose } },
          { actorId: of.userId, targetId: row.id, requestId: request.requestId },
          tx,
        );
        return { id: row.id, code };
      }
      throw new Error('no free proof code');
    });
    return {
      proof: {
        id: made.id,
        code: atReception ? null : made.code,
        phrase: PHRASES[of.purpose],
        platformPhone,
        expiresAt: expiresAt.toISOString(),
        state: 'waiting',
      },
      cookie: proofCookieFor(secret),
    };
  }

  /**
   * The same device that a proof is tied to, for what else it holds before anyone is signed in
   * (A-11a-04: the time held): its keyed hash, or null without the cookie.
   */
  deviceHmac(cookie: string | undefined): string | null {
    const secret = deviceSecretOf(cookie);
    return secret === null ? null : this.#keys.of('device', secret);
  }

  /** What a session that the proof opens on that device is known by; the same whenever it is asked. */
  sessionToken(proofId: string, cookie: string | undefined): string | undefined {
    const secret = deviceSecretOf(cookie);
    return secret === null ? undefined : this.#keys.sessionOf(proofId, secret);
  }

  /** The same, with the cookie to set: a device seen for the first time gets one. */
  device(cookie: string | undefined): { hmac: string; cookie: string } {
    const secret = deviceSecretOf(cookie) ?? newDeviceSecret();
    return { hmac: this.#keys.of('device', secret), cookie: proofCookieFor(secret) };
  }

  /** Who asks to hold a time, whatever its cookie says: the account, or the network of a stranger. */
  askerHmac(of: { accountId: string } | { ip: string }): string {
    return 'ip' in of ? this.#keys.network(of.ip) : this.#keys.of('account', of.accountId);
  }

  /** The proof this device started, or null for any other device, purpose or id. */
  async find(id: string, purpose: ProofPurpose, cookie: string | undefined, tx?: Tx) {
    const secret = deviceSecretOf(cookie);
    if (secret === null) return null;
    const read = async (t: Tx) => {
      const [row] = await t
        .select()
        .from(phoneProof)
        .where(
          and(
            eq(phoneProof.id, id),
            eq(phoneProof.purpose, purpose),
            eq(phoneProof.deviceHmac, this.#keys.of('device', secret)),
          ),
        );
      return row ?? null;
    };
    return tx ? read(tx) : this.authDb.withAuth(read);
  }

  /** What the asking device sees of its proof now. */
  stateOf(row: ProofRow): PhoneProofState {
    if (row.state === 'verified') return 'verified';
    return row.expiresAt <= this.clock.now() ? 'expired' : row.state;
  }

  /**
   * A patient's proof whose phone reception may confirm too, where no message arrives (A-11b-04):
   * once a claim of the same number is verified the proof is, and while one waits the proof does.
   * The proof keeps the clinic (`provenIn`), which bounds what it opens (ADR-0069).
   */
  async withClaim(row: ProofRow, claimId: string | null, requestId: string): Promise<ProofRow> {
    if (claimId === null || row.state === 'verified') return row;
    return this.authDb.withAuth(async (tx) => {
      const [claim] = await tx.select().from(phoneClaim).where(eq(phoneClaim.id, claimId));
      if (!claim || !this.provesPhone(row, claim.phoneE164)) return row;
      if (claim.verifiedAt === null) {
        return claim.expiresAt > row.expiresAt ? { ...row, expiresAt: claim.expiresAt } : row;
      }
      const [proven] = await tx
        .update(phoneProof)
        .set({ state: 'verified', verifiedAt: claim.verifiedAt, provenIn: claim.verifiedIn })
        .where(and(eq(phoneProof.id, row.id), ne(phoneProof.state, 'verified')))
        .returning();
      if (!proven) {
        const [now] = await tx.select().from(phoneProof).where(eq(phoneProof.id, row.id));
        return now ?? row;
      }
      await this.audit.record(
        { event: 'auth.phone_verified', data: { purpose: row.purpose } },
        { actorId: null, targetId: row.id, requestId },
        tx,
      );
      return proven;
    });
  }

  /** The proof as its page reads it again: never the code. */
  async view(row: ProofRow): Promise<PhoneProof> {
    const platformPhone = (await this.number.read())?.numberE164 ?? (await this.#platformPhone());
    return {
      id: row.id,
      code: null,
      phrase: PHRASES[row.purpose],
      platformPhone,
      expiresAt: row.expiresAt.toISOString(),
      state: this.stateOf(row),
    };
  }

  /** True when `phoneE164` is the number the proof was started for. */
  provesPhone(row: ProofRow, phoneE164: string): boolean {
    return row.phoneHmac === this.#keys.of('phone', phoneE164);
  }

  /**
   * One message to the platform's number, handled once. Returns the purpose it proved, to be
   * answered once in the same chat; null for everything else, which is never answered.
   */
  receive(message: ProofMessage, requestId: string): Promise<ProofPurpose | null> {
    const now = this.clock.now();
    const senderHmac =
      message.phoneE164 === null ? null : this.#keys.of('phone', message.phoneE164);
    const hidden = message.phoneE164 === null;
    return this.authDb.withAuth(async (tx) => {
      await tx
        .delete(platformInbound)
        .where(lt(platformInbound.receivedAt, new Date(now.getTime() - DAY)));
      const [seen] = await tx
        .insert(platformInbound)
        .values({ eventHash: message.hash, senderHmac, hidden, receivedAt: now })
        .onConflictDoNothing({ target: platformInbound.eventHash })
        .returning({ id: platformInbound.id });
      if (!seen) return null;
      const said = saidIn(message.text);
      if (said === null) return null;
      if (senderHmac !== null && (await senderCount(tx, senderHmac, now)) > PROOF_LIMITS.perSender)
        return null;
      const [proof] = await tx
        .select()
        .from(phoneProof)
        .where(eq(phoneProof.codeHmac, this.#keys.of('code', said.code)))
        .for('update');
      if (!proof) return null;
      const failed = async (reason: ProofFailure) => {
        if (reason === 'hidden_number' || reason === 'wrong_sender') {
          await tx.update(phoneProof).set({ state: reason }).where(eq(phoneProof.id, proof.id));
        }
        await this.audit.record(
          { event: 'auth.phone_proof_failed', data: { purpose: proof.purpose, reason } },
          { actorId: proof.userId, targetId: proof.id, requestId },
          tx,
        );
        return null;
      };
      // After the words of something else: not what the person meant, whoever told them to send it.
      if (PHRASES[proof.purpose] !== said.phrase) return failed('wrong_phrase');
      if (proof.state === 'verified') return failed('already_used');
      if (proof.expiresAt <= now) return failed('expired');
      if (message.phoneE164 === null) return failed('hidden_number');
      if (!this.provesPhone(proof, message.phoneE164)) return failed('wrong_sender');
      const userId = await this.#provedFor(tx, proof, message.phoneE164, now);
      if (proof.purpose === 'staff_phone' && userId === null) return failed('wrong_sender');
      await tx
        .update(phoneProof)
        .set({ state: 'verified', verifiedAt: now, userId })
        .where(eq(phoneProof.id, proof.id));
      await this.audit.record(
        { event: 'auth.phone_verified', data: { purpose: proof.purpose } },
        { actorId: userId, targetId: proof.id, requestId },
        tx,
      );
      // The one answer: taken here, in the message's own transaction, so there is never a second;
      // none for a message that waited longer than a code lives.
      if (now.getTime() - message.sentAt.getTime() > PROOF_RULES.minutes * MINUTE) return null;
      await tx
        .update(platformInbound)
        .set({ repliedAt: now })
        .where(eq(platformInbound.id, seen.id));
      return proof.purpose;
    });
  }

  /** Deletes what is a day past its use, also when nobody proves a phone any more. */
  async purge(): Promise<void> {
    const before = new Date(this.clock.now().getTime() - DAY);
    await this.authDb.withAuth(async (tx) => {
      await tx.delete(phoneProof).where(lt(phoneProof.expiresAt, before));
      await tx.delete(phoneClaim).where(lt(phoneClaim.expiresAt, before));
      await tx.delete(platformInbound).where(lt(platformInbound.receivedAt, before));
    });
  }

  /** The account the proof is for, marked or found now that the phone itself has spoken. */
  async #provedFor(tx: Tx, proof: ProofRow, phoneE164: string, now: Date): Promise<string | null> {
    if (proof.purpose === 'staff_phone') {
      if (proof.userId === null) return null;
      // Only while it is still the account's number.
      const marked = await tx
        .update(user)
        .set({ phoneNumberVerified: true, phoneVerifiedAt: now, updatedAt: now })
        .where(and(eq(user.id, proof.userId), eq(user.phoneNumber, phoneE164)))
        .returning({ id: user.id });
      return marked[0]?.id ?? null;
    }
    if (proof.purpose === 'staff_password') return userIdByPhone(tx, phoneE164);
    return null;
  }

  /**
   * Whether a forgotten password may be set for `userId` by phone alone: never an owner's or a
   * super admin's (OD-267).
   */
  maySetPassword(userId: string): Promise<boolean> {
    return this.authDb.withUser(userId, async (tx) => {
      const [admin] = await tx
        .select({ id: platformAdmin.userId })
        .from(platformAdmin)
        .where(eq(platformAdmin.userId, userId));
      return admin === undefined && !(await ownsAnyClinic(tx, userId));
    });
  }
}

/** The code in a message and the phrase before it; null when it says neither phrase with a code. */
function saidIn(text: string | null): { code: string; phrase: string } | null {
  if (text === null) return null;
  for (const phrase of new Set(Object.values(PHRASES))) {
    const code = codeInMessage(text, phrase);
    if (code !== null) return { code, phrase };
  }
  return null;
}

/** 429 `rate_limited` until the oldest of the last hour's proofs matching `where` is an hour old. */
async function limit(tx: Tx, where: SQL | undefined, max: number, now: Date): Promise<void> {
  const since = new Date(now.getTime() - HOUR);
  const rows = await tx
    .select({ at: phoneProof.createdAt })
    .from(phoneProof)
    .where(and(where, gte(phoneProof.createdAt, since)))
    .orderBy(asc(phoneProof.createdAt));
  const oldest = rows[rows.length - max];
  if (oldest) throw new ApiError(429, 'rate_limited', new Date(oldest.at.getTime() + HOUR));
}

/** How many messages this sender sent in the last hour, this one counted. */
async function senderCount(tx: Tx, senderHmac: string, now: Date): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(platformInbound)
    .where(
      and(
        eq(platformInbound.senderHmac, senderHmac),
        gte(platformInbound.receivedAt, new Date(now.getTime() - HOUR)),
      ),
    );
  return row?.n ?? 0;
}
