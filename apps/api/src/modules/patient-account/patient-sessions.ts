// Patients' sessions (spec A-11a criteria 18, 27; A-11b criterion 2; ADR-0063; slices A-11a-04, A-11b-04):
// opened in the transaction that uses a proof. A browser holds a cookie for 30 days; the app holds a
// token, 90 days after its last use, and is a device of «أجهزتي». Neither passes for the other. A session
// that ended stays for a while, so that a phone learns why and erases what it keeps. Read on the auth
// path; the guard asks here on @PatientOnly routes only.
import { Inject, Injectable } from '@nestjs/common';
import {
  PATIENT_APP_HEADER,
  PATIENT_APP_RULES,
  PATIENT_APP_VERSION,
  PATIENT_OWN_WORK_HEADER,
  PATIENT_RULES,
  patientAppointment,
  patientAppointments,
  patientAppointmentTurn,
  patientDeviceSave,
  patientHome,
  patientInbox,
  patientPushReceipts,
} from '@shifa/contracts';
import {
  type AuthDb,
  type PatientClient,
  patientAccount,
  patientDevice,
  patientSession,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, gt, isNotNull, isNull, lte, ne } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { PatientPort, PatientPrincipal } from '../../access/index.ts';
import { isOlder } from '../../config/patient-app.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { parseCookies, patientTokenOf, type RequestMeta } from '../../platform/request-meta.ts';
import { AUTH_DB, IdentityAudit } from '../identity/index.ts';
import { PATIENT_APP_OPTIONS, type PatientAppConfig } from './patient-app-options.ts';
import { refuseAsked } from './recovery-wait.ts';
import {
  newPatientToken,
  PATIENT_COOKIE,
  patientCookieFor,
  tokenHashOf,
} from './session-cookie.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** How long after its end a session is still known, to tell its phone why. */
const REMEMBERED_DAYS = 30;

/** How a request says who it is: a browser by its cookie, the app by its token. */
export interface SessionCredential {
  client: PatientClient;
  secret: string | undefined;
}

export const credentialOf = (request: RequestMeta): SessionCredential =>
  request.patientToken === undefined
    ? { client: 'web', secret: request.cookie(PATIENT_COOKIE) }
    : { client: 'app', secret: request.patientToken };

/** Who opens a session: the app names its phone. */
export interface SessionClient {
  client: PatientClient;
  /** The clinic whose reception confirmed the phone; null: the phone itself proved it. */
  provenIn: string | null;
  model?: string | null;
  appVersion?: string | null;
  /** One that its device can ask for again; else a random one. */
  token?: string;
}

/**
 * What the app asks while nobody touches it (`byItself` in the app): that a push arrived, its line, the
 * appointment, its turn and the lists on the screen read again, and a new push address. On any other
 * route the header says nothing.
 */
const OWN_WORK: ReadonlySet<string> = new Set(
  [
    patientPushReceipts,
    patientDeviceSave,
    patientInbox,
    patientHome,
    patientAppointments,
    patientAppointment,
    patientAppointmentTurn,
  ].map(({ method, path }) => `${method} ${path}`),
);

/** Of a new session, one of the two: the browser's Set-Cookie line, or the app's token. */
export interface OpenedSession {
  id: string;
  cookie: string | null;
  token: string | null;
}

const versionOf = ({ headers }: FastifyRequest): string | undefined => {
  const header = headers[PATIENT_APP_HEADER];
  return PATIENT_APP_VERSION.exec(typeof header === 'string' ? header : '')?.[1];
};

@Injectable()
export class PatientSessions implements PatientPort {
  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
    @Inject(PATIENT_APP_OPTIONS) private readonly app: PatientAppConfig,
  ) {}

  admit(request: FastifyRequest): void {
    const version = versionOf(request);
    if (version !== undefined && isOlder(version, this.app.oldest)) {
      throw new ApiError(426, 'app_too_old');
    }
  }

  async authenticate(request: FastifyRequest): Promise<PatientPrincipal | null> {
    const secret = patientTokenOf(request.headers.authorization);
    if (secret === undefined) {
      const cookie = parseCookies(request.headers.cookie).get(PATIENT_COOKIE);
      return this.find({ client: 'web', secret: cookie });
    }
    // What the app does by itself is no use of the account: a push that says somebody asks for it would
    // refuse them, though its holder saw nothing (ADR-0069). The phone's own word is enough for that:
    // only who holds the session sends it, and all it does is that a request refuses nobody.
    const byItself =
      request.headers[PATIENT_OWN_WORK_HEADER] === '1' &&
      OWN_WORK.has(`${request.method} ${request.routeOptions.url ?? ''}`);
    const patient = await this.#read({ client: 'app', secret }, byItself);
    // One that is known no more went with its account, or ended long ago.
    if (patient === null || patient === 'ended') throw new ApiError(401, 'session_ended');
    if (patient === 'expired') throw new ApiError(401, 'session_expired');
    if (patient.deletesOn !== null && patient.deletesOn <= this.clock.now()) {
      throw new ApiError(410, 'account_erased');
    }
    return { ...patient, appVersion: versionOf(request) };
  }

  /** The account open under this cookie or token now, or null. */
  async find(credential: SessionCredential): Promise<PatientPrincipal | null> {
    const patient = await this.#read(credential);
    if (patient === null || typeof patient === 'string') return null;
    return patient.deletesOn !== null && patient.deletesOn <= this.clock.now() ? null : patient;
  }

  async #read(
    { client, secret }: SessionCredential,
    byItself = false,
  ): Promise<PatientPrincipal | 'ended' | 'expired' | null> {
    const hash = tokenHashOf(secret);
    if (hash === null) return null;
    const now = this.clock.now();
    return this.authDb.withAuth(async (tx) => {
      const [row] = await tx
        .select({
          accountId: patientSession.accountId,
          sessionId: patientSession.id,
          expiresAt: patientSession.expiresAt,
          client: patientSession.client,
          provenIn: patientSession.provenIn,
          lastUsedAt: patientSession.lastUsedAt,
          endedAt: patientSession.endedAt,
          deletesOn: patientAccount.deletesOn,
          askedAt: patientAccount.askedAt,
        })
        .from(patientSession)
        .innerJoin(patientAccount, eq(patientAccount.id, patientSession.accountId))
        .where(and(eq(patientSession.tokenHash, hash), eq(patientSession.client, client)));
      if (!row) return null;
      const { lastUsedAt, endedAt, askedAt, ...patient } = row;
      if (endedAt !== null) return 'ended';
      if (row.expiresAt <= now) return 'expired';
      if (byItself) return patient;
      // Hourly is often enough, and spares a write on every request; but the first use after somebody
      // asked for the account refuses them, and is written at once.
      const refuses = askedAt !== null && lastUsedAt <= askedAt;
      if (!refuses && now.getTime() - lastUsedAt.getTime() < HOUR) return patient;
      if (refuses) await refuseAsked(tx, row.accountId, now);
      const expiresAt = client === 'app' ? expiryOf(client, now) : row.expiresAt;
      await tx
        .update(patientSession)
        .set({ lastUsedAt: now, expiresAt })
        .where(and(eq(patientSession.id, row.sessionId), isNull(patientSession.endedAt)));
      return { ...patient, expiresAt };
    });
  }

  /** A new session in `tx`: a cookie to set, or the app's token, said once. */
  async open(tx: Tx, accountId: string, of: SessionClient): Promise<OpenedSession> {
    const now = this.clock.now();
    await tx
      .delete(patientSession)
      .where(lte(patientSession.expiresAt, new Date(now.getTime() - REMEMBERED_DAYS * DAY)));
    const token = of.token ?? newPatientToken();
    const tokenHash = tokenHashOf(token);
    if (tokenHash === null) throw new Error('patient token malformed');
    const [made] = await tx
      .insert(patientSession)
      .values({
        accountId,
        tokenHash,
        client: of.client,
        provenIn: of.provenIn,
        createdAt: now,
        lastUsedAt: now,
        expiresAt: expiryOf(of.client, now),
      })
      .returning({ id: patientSession.id });
    if (!made) throw new Error('patient session not written');
    const { id } = made;
    if (of.client === 'web') return { id, cookie: patientCookieFor(token), token: null };
    await tx.insert(patientDevice).values({
      id,
      accountId,
      model: of.model ?? null,
      appVersion: of.appVersion ?? null,
      createdAt: now,
      updatedAt: now,
    });
    return { id, cookie: null, token };
  }

  /** The sessions that are open, for «أجهزتي»: the last used first. */
  list(accountId: string): Promise<{ id: string; model: string | null; lastUsedAt: Date }[]> {
    return this.authDb.withAuth((tx) =>
      tx
        .select({
          id: patientSession.id,
          model: patientDevice.model,
          lastUsedAt: patientSession.lastUsedAt,
        })
        .from(patientSession)
        .leftJoin(patientDevice, eq(patientDevice.id, patientSession.id))
        .where(
          and(
            eq(patientSession.accountId, accountId),
            isNull(patientSession.endedAt),
            gt(patientSession.expiresAt, this.clock.now()),
          ),
        )
        .orderBy(desc(patientSession.lastUsedAt), desc(patientSession.id)),
    );
  }

  /** The session of the request, or another of its account; false when there is no such one. */
  end(
    { accountId, sessionId }: PatientPrincipal,
    requestId: string,
    other: string = sessionId,
  ): Promise<boolean> {
    return this.authDb.withAuth(async (tx) => {
      if (!(await this.endOne(tx, accountId, other))) return false;
      await this.audit.record(
        { event: 'auth.patient_signed_out' },
        { actorId: null, targetId: accountId, requestId },
        tx,
      );
      return true;
    });
  }

  /** Ends one session of an account; push no longer reaches its phone. False when it is over. */
  async endOne(tx: Tx, accountId: string, sessionId: string): Promise<boolean> {
    const ended = await tx
      .update(patientSession)
      .set({ endedAt: this.clock.now() })
      .where(
        and(
          eq(patientSession.id, sessionId),
          eq(patientSession.accountId, accountId),
          isNull(patientSession.endedAt),
        ),
      )
      .returning({ id: patientSession.id });
    if (ended.length === 0) return false;
    await tx.delete(patientDevice).where(eq(patientDevice.id, sessionId));
    return true;
  }

  /** Whether the account is open anywhere now. */
  async isOpen(tx: Tx, accountId: string): Promise<boolean> {
    const open = await tx.$count(
      patientSession,
      and(
        eq(patientSession.accountId, accountId),
        isNull(patientSession.endedAt),
        gt(patientSession.expiresAt, this.clock.now()),
      ),
    );
    return open > 0;
  }

  /**
   * The phone itself proved the account's number: what a reception's word had opened ends, and what
   * waits is refused (ADR-0069).
   */
  async phoneSpoke(tx: Tx, accountId: string): Promise<void> {
    await refuseAsked(tx, accountId, this.clock.now());
    const rows = await tx
      .select({ id: patientSession.id })
      .from(patientSession)
      .where(
        and(
          eq(patientSession.accountId, accountId),
          isNotNull(patientSession.provenIn),
          isNull(patientSession.endedAt),
        ),
      );
    for (const { id } of rows) await this.endOne(tx, accountId, id);
  }

  /**
   * The phone proved the number for a session that a reception's word had opened: it reaches the whole
   * account from now on, and the others that such a word opened end. `was`: the clinic of that word,
   * null when it was proven before. Null when the session is over.
   */
  async proved(
    tx: Tx,
    accountId: string,
    sessionId: string,
  ): Promise<{ was: string | null } | null> {
    const own = and(
      eq(patientSession.id, sessionId),
      eq(patientSession.accountId, accountId),
      isNull(patientSession.endedAt),
    );
    const [row] = await tx
      .select({ was: patientSession.provenIn })
      .from(patientSession)
      .where(own)
      .for('update');
    if (!row) return null;
    if (row.was === null) return row;
    await tx.update(patientSession).set({ provenIn: null }).where(own);
    await this.phoneSpoke(tx, accountId);
    return row;
  }

  /**
   * Another account is opened in this browser: its cookie is about to be replaced, so the session
   * that cookie holds ends here, and nothing else of that account. The app's token is no cookie.
   */
  async endReplaced(
    tx: Tx,
    held: SessionCredential,
    openedAccountId: string,
    requestId: string,
  ): Promise<void> {
    const tokenHash = held.client === 'web' ? tokenHashOf(held.secret) : null;
    if (tokenHash === null) return;
    const [row] = await tx
      .select({ id: patientSession.id, accountId: patientSession.accountId })
      .from(patientSession)
      .where(
        and(
          eq(patientSession.tokenHash, tokenHash),
          eq(patientSession.client, 'web'),
          ne(patientSession.accountId, openedAccountId),
          gt(patientSession.expiresAt, this.clock.now()),
        ),
      );
    if (!row || !(await this.endOne(tx, row.accountId, row.id))) return;
    await this.audit.record(
      { event: 'auth.patient_signed_out' },
      { actorId: null, targetId: row.accountId, requestId },
      tx,
    );
  }

  /** Ends every session of an account, but `except`. */
  async endAll(tx: Tx, accountId: string, except?: string): Promise<void> {
    await tx
      .update(patientSession)
      .set({ endedAt: this.clock.now() })
      .where(
        and(
          eq(patientSession.accountId, accountId),
          isNull(patientSession.endedAt),
          except === undefined ? undefined : ne(patientSession.id, except),
        ),
      );
    await tx
      .delete(patientDevice)
      .where(
        and(
          eq(patientDevice.accountId, accountId),
          except === undefined ? undefined : ne(patientDevice.id, except),
        ),
      );
  }
}

const expiryOf = (client: PatientClient, now: Date): Date =>
  new Date(
    now.getTime() +
      (client === 'app' ? PATIENT_APP_RULES.sessionDays : PATIENT_RULES.sessionDays) * DAY,
  );
