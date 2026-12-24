// Goes on with what the API makes for clinics when nobody asks (slice A-12-04; the backlog's note on
// report files): a while after the start and every few minutes, the clinics with a report file or an
// export due, by id alone, one clinic after another. Without it a clinic nobody opens would keep an
// export past its 72 hours after a restart, since the timers of a process end with it.
import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { clinicsWithFilesDue, type ShifaDb } from '@shifa/db';
import { jobScope } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { describeError } from '../../platform/errors.ts';
import { ReportFileJob } from '../reports/index.ts';
import { ExportCleaner } from './export-cleaner.ts';

const FIRST_MS = 20_000;
const EVERY_MS = 10 * 60_000;
const BATCH = 200;

@Injectable()
export class MadeFilesSweep implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #log = new Logger('MadeFiles');
  #timer: NodeJS.Timeout | undefined;
  #run: Promise<void> | null = null;
  #closed = false;

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ReportFileJob) private readonly reports: ReportFileJob,
    @Inject(ExportCleaner) private readonly cleaner: ExportCleaner,
  ) {}

  onApplicationBootstrap(): void {
    this.#later(FIRST_MS);
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.#closed = true;
    clearTimeout(this.#timer);
    await this.#run;
  }

  #later(ms: number): void {
    if (this.#closed) return;
    this.#timer = setTimeout(() => {
      this.#run = this.run()
        .catch((err: unknown) => {
          // The database is away: the next one goes on.
          this.#log.warn({ err: describeError(err) }, 'the sweep of made files stopped');
        })
        .finally(() => {
          this.#later(EVERY_MS);
        });
    }, ms);
    this.#timer.unref();
  }

  async run(): Promise<void> {
    for (const tenantId of await clinicsWithFilesDue(this.db, this.clock.now(), BATCH)) {
      if (this.#closed) return;
      const scope = jobScope({ tenantId });
      this.reports.nudge(scope);
      this.cleaner.nudge(scope);
      await Promise.all([this.reports.settled(), this.cleaner.settled()]);
    }
  }
}
