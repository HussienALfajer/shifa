// Erases the accounts whose fourteen days are over (spec A-11b criteria 6, 51, 71; slice A-11b-04): in every
// clinic their links and sharing end and what only served the app goes, then the account goes with its
// people, answers, inbox, devices, favourites and codes. The clinic keeps its charts, appointments
// and papers. A file that somebody else reads by this account's consent closes: nobody is left who
// could take the consent back. An account goes only once every clinic was done, so what broke off is
// done again at the next run.
import { randomUUID } from 'node:crypto';
import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import {
  type AuthDb,
  appNews,
  chartLink,
  chartLinkAttempt,
  clinicsOfAccount,
  healthSharing,
  patientAccount,
  patientConsentCode,
  type Tx,
  turnAlert,
} from '@shifa/db';
import { and, asc, eq, inArray, isNull, lte } from 'drizzle-orm';
import { NO_PERSON, patientScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { AUTH_DB, IdentityAudit } from '../identity/index.ts';
import { endLink, isClosure, type LinkActor, setFile } from '../patients/index.ts';

const EVERY_MS = 10 * 60_000;
const DAY = 86_400_000;
const BATCH = 50;
/** A consent's code is of no use to anybody a day after its ten minutes. */
const CODES_KEPT_MS = DAY;

@Injectable()
export class AccountEraser implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #log = new Logger('PatientApp');
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<unknown> = Promise.resolve();

  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(IdentityAudit) private readonly audit: IdentityAudit,
  ) {}

  onApplicationBootstrap(): void {
    this.#timer = setInterval(() => {
      this.#running = this.#running
        .then(() => this.run())
        .catch((err: unknown) => {
          this.#log.warn({ err: describeError(err) }, 'accounts not erased');
        });
    }, EVERY_MS);
    this.#timer.unref();
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.#timer);
    await this.#running;
  }

  /** How many accounts were erased; what is left waits for the next run. */
  async run(): Promise<number> {
    const now = this.clock.now();
    const due = await this.authDb.withAuth(async (tx) => {
      await tx
        .delete(patientConsentCode)
        .where(lte(patientConsentCode.expiresAt, new Date(now.getTime() - CODES_KEPT_MS)));
      return tx
        .select({ id: patientAccount.id })
        .from(patientAccount)
        .where(lte(patientAccount.deletesOn, now))
        .orderBy(asc(patientAccount.deletesOn))
        .limit(BATCH);
    });
    let erased = 0;
    for (const { id } of due) {
      try {
        if (await this.#erase(id, now)) erased += 1;
      } catch (err) {
        // One that fails never keeps those after it waiting.
        this.#log.warn({ err: describeError(err), accountId: id }, 'account not erased');
      }
    }
    return erased;
  }

  async #erase(accountId: string, now: Date): Promise<boolean> {
    const requestId = randomUUID();
    // Also those it left before: rows with its id are there too.
    const clinics = await this.authDb.withAuth((tx) => clinicsOfAccount(tx, accountId));
    for (const tenantId of clinics) {
      const actor = { scope: patientScope({ tenantId, actor: 'system' }), requestId, now };
      await this.tenants.run(actor.scope, (tx) => leaveClinic(tx, actor, accountId));
    }
    return this.authDb.withAuth(async (tx) => {
      // Two processes may look at once: the row goes, with all that is its own, in one of them.
      const gone = await tx
        .delete(patientAccount)
        .where(and(eq(patientAccount.id, accountId), lte(patientAccount.deletesOn, now)))
        .returning({ id: patientAccount.id });
      if (gone.length === 0) return false;
      await this.audit.record(
        { event: 'auth.patient_erased' },
        { actorId: null, targetId: accountId, requestId },
        tx,
      );
      return true;
    });
  }
}

async function leaveClinic(tx: Tx, actor: LinkActor, accountId: string): Promise<void> {
  const { now } = actor;
  const open = (whose: typeof chartLink.accountId | typeof chartLink.consentFrom) =>
    tx
      .select()
      .from(chartLink)
      .where(and(eq(whose, accountId), isNull(chartLink.endedAt)))
      .for('update');
  for (const link of await open(chartLink.consentFrom)) {
    await setFile(tx, actor, link, { why: null, closed: true, because: 'stopped' });
  }
  for (const link of await open(chartLink.accountId)) await endLink(tx, actor, link);
  // What it said of itself goes, also of somebody it only booked for.
  await tx
    .update(healthSharing)
    .set({ shared: false, said: {}, updatedAt: now })
    .where(eq(healthSharing.accountId, accountId));
  await tx.delete(turnAlert).where(eq(turnAlert.accountId, accountId));
  await tx.delete(appNews).where(eq(appNews.accountId, accountId));
  // The tries on a number still count, of nobody: a new account does not renew them (criterion 73).
  await tx
    .update(chartLinkAttempt)
    .set({ accountId: NO_PERSON, personId: NO_PERSON, phoneTail: '000' })
    .where(eq(chartLinkAttempt.accountId, accountId));
  // Its number is kept with what the clinic closed to it alone, as a keyed hash.
  const links = await tx.select().from(chartLink).where(eq(chartLink.accountId, accountId));
  const ids = links.filter((l) => !isClosure(l)).map((l) => l.id);
  if (ids.length === 0) return;
  await tx.update(chartLink).set({ phoneHmac: null }).where(inArray(chartLink.id, ids));
}
