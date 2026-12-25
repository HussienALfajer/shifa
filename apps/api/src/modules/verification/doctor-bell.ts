// What a doctor's own bell says of their verification (spec A-11a criteria 3, 4; the screen
// contract's "What was decided"; slice A-11a-04), in every clinic they work in: that it was decided,
// after the decision, and once for each licence that its end is within 30 days. The job looks a
// minute after the start and every six hours; what it tells is marked first, in an audited action, so two processes tell it once.
import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { VERIFICATION_RULES } from '@shifa/contracts';
import { doctorProfile, doctorVerification, type NoticeKindKey, type PlatformDb } from '@shifa/db';
import { and, asc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { publicScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { DoctorClinics } from '../identity/index.ts';
import { addNotice } from '../messaging/index.ts';
import { addDays, DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { VERIFICATION_PLATFORM_DB } from './tokens.ts';

const FIRST_MS = 60_000;
const EVERY_MS = 6 * 3_600_000;
const BATCH = 100;
/** The job acts as nobody. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

/** Ends a run that found nothing without leaving an audit row. */
class NobodyToTell extends Error {}

@Injectable()
export class DoctorBell implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #log = new Logger('DoctorBell');
  #first: NodeJS.Timeout | undefined;
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> = Promise.resolve();

  constructor(
    @Inject(VERIFICATION_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(DoctorClinics) private readonly clinics: DoctorClinics,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap(): void {
    this.#first = setTimeout(() => {
      this.#nudge();
    }, FIRST_MS);
    this.#first.unref();
    this.#timer = setInterval(() => {
      this.#nudge();
    }, EVERY_MS);
    this.#timer.unref();
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearTimeout(this.#first);
    clearInterval(this.#timer);
    await this.#running;
  }

  #nudge(): void {
    this.#running = this.#running
      .then(() => this.run())
      .then(
        () => undefined,
        (err: unknown) => {
          this.#log.warn({ err: describeError(err) }, 'licence ends not told');
        },
      );
  }

  /** After a decision that stands: a bell that fails is no reason to answer that it failed. */
  async decided(userId: string): Promise<void> {
    await this.#ring(userId, 'verification_decided');
  }

  /** How many doctors were told of their licence's end. */
  async run(): Promise<number> {
    let told = 0;
    for (;;) {
      const ids = await this.#take();
      for (const id of ids) await this.#ring(id, 'licence_ending');
      told += ids.length;
      if (ids.length < BATCH) return told;
    }
  }

  async #take(): Promise<string[]> {
    const today = todayIn(DEFAULT_TIME_ZONE, this.clock);
    try {
      return await this.platformDb.withPlatformAdmin(
        { actorId: NOBODY, event: 'verification.licences_told' },
        async (tx, audit) => {
          const rows = await tx
            .select({ id: doctorVerification.userId })
            .from(doctorVerification)
            .innerJoin(doctorProfile, eq(doctorProfile.userId, doctorVerification.userId))
            .where(
              and(
                eq(doctorProfile.standing, 'verified'),
                gte(doctorVerification.approvedLicenceEndsOn, today),
                lte(
                  doctorVerification.approvedLicenceEndsOn,
                  addDays(today, VERIFICATION_RULES.licenceNoticeDays),
                ),
                sql`${doctorVerification.licenceToldFor} is distinct from ${doctorVerification.approvedLicenceEndsOn}`,
              ),
            )
            .orderBy(asc(doctorVerification.userId))
            .limit(BATCH)
            .for('update', { of: doctorVerification, skipLocked: true });
          const ids = rows.map((r) => r.id);
          if (ids.length === 0) throw new NobodyToTell();
          await tx
            .update(doctorVerification)
            .set({ licenceToldFor: sql`${doctorVerification.approvedLicenceEndsOn}` })
            .where(inArray(doctorVerification.userId, ids));
          audit.setData({ doctors: String(ids.length) });
          return ids;
        },
      );
    } catch (err) {
      if (err instanceof NobodyToTell) return [];
      throw err;
    }
  }

  async #ring(userId: string, kind: NoticeKindKey): Promise<void> {
    try {
      for (const { clinicId: tenantId, memberId } of await this.clinics.of(userId)) {
        await this.tenants.run(publicScope({ tenantId }), (tx) =>
          addNotice(tx, { tenantId, kind, branchId: null, memberId, at: this.clock.now() }),
        );
      }
    } catch (err) {
      this.#log.warn({ err: describeError(err), userId }, 'a doctor not told');
    }
  }
}
