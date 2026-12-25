// Ends the requests nobody answered in time (spec A-11a criteria 22, 37; slice A-11a-04): the time is
// free again and the patient is told, an asked move leaves its appointment as it is. Which clinics
// have one comes from a function that names ids only; each is then ended in its clinic. Two
// processes may look at once: the row's lock and its state decide.

import { randomUUID } from 'node:crypto';
import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { appointment, clinicsWithRequestsDue, type ShifaDb } from '@shifa/db';
import { and, asc, eq, lte } from 'drizzle-orm';
import { patientScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { describeError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  isWaiting,
  TODAY_CHANGES_PORT,
  type TodayChangesPort,
} from '../appointments/index.ts';
import { endRequest, lockRequest } from './request-end.ts';

const EVERY_MS = 30_000;
const CLINICS = 100;
const PER_CLINIC = 50;

@Injectable()
export class RequestSweep implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #log = new Logger('OnlineBooking');
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> = Promise.resolve();

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort,
  ) {}

  onApplicationBootstrap(): void {
    this.#timer = setInterval(() => {
      this.#running = this.#running
        .then(() => this.run())
        .then(
          () => undefined,
          (err: unknown) => {
            this.#log.warn({ err: describeError(err) }, 'requests not swept');
          },
        );
    }, EVERY_MS);
    this.#timer.unref();
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.#timer);
    await this.#running;
  }

  /** How many requests ended; what is left waits for the next run. */
  async run(): Promise<number> {
    let ended = 0;
    for (const tenantId of await clinicsWithRequestsDue(this.db, this.clock.now(), CLINICS)) {
      try {
        ended += await this.#clinic(tenantId);
      } catch (err) {
        this.#log.warn({ err: describeError(err), tenantId }, 'requests of a clinic not ended');
      }
    }
    return ended;
  }

  async #clinic(tenantId: string): Promise<number> {
    const scope = patientScope({ tenantId, actor: 'system' });
    const now = this.clock.now();
    const due = await this.tenants.read(scope, (tx) =>
      tx
        .select({ id: appointment.id })
        .from(appointment)
        .where(
          and(
            eq(appointment.approval, 'waiting'),
            eq(appointment.status, 'booked'),
            lte(appointment.decideBy, now),
          ),
        )
        .orderBy(asc(appointment.decideBy))
        .limit(PER_CLINIC),
    );
    let ended = 0;
    for (const { id } of due) {
      try {
        if (await this.#end(scope, id, now)) ended += 1;
      } catch (err) {
        // One that fails never keeps those after it waiting.
        this.#log.warn(
          { err: describeError(err), tenantId, appointmentId: id },
          'request not ended',
        );
      }
    }
    return ended;
  }

  async #end(scope: RequestScope, id: string, now: Date): Promise<boolean> {
    const changed = await this.tenants.run(scope, async (tx): Promise<AppointmentRow[]> => {
      const request = await lockRequest(tx, id);
      if (!request || !isWaiting(request.row)) return [];
      const written = await endRequest({ tx, scope, now, requestId: randomUUID() }, request, null);
      return [request.row, written];
    });
    if (changed.length > 0) await this.today.changed(scope, changed);
    return changed.length > 0;
  }
}
