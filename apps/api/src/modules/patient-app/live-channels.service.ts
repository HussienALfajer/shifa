// The live channel (spec A-11b criteria 16, 19; slice A-11b-04): one for each queue the account has a turn in
// today. A clinic that cannot be read is left out, and the app polls that one.
import { Inject, Injectable } from '@nestjs/common';
import type { PatientRealtimeToken } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { isWaiting } from '../appointments/index.ts';
import { MyPlaces } from '../online-booking/index.ts';
import { queueOf } from '../queue/index.ts';
import { TurnChannels } from '../realtime/index.ts';
import { LinkBooks } from './link-books.ts';
import { todaysOf } from './todays.ts';

const OVER: ReadonlySet<string> = new Set(['done', 'no_show']);

@Injectable()
export class LiveChannels {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(TurnChannels) private readonly channels: TurnChannels,
  ) {}

  async token(patient: PatientPrincipal): Promise<PatientRealtimeToken> {
    const { accountId } = patient;
    this.channels.assertOn();
    const now = this.clock.now();
    const { books } = await this.links.each(
      await this.places.visited(patient),
      async (tenantId) => {
        const places = await this.places.ahead(patient, tenantId, { now });
        const ids = places.map((p) => p.id);
        const queues = await this.links.run(tenantId, 'patient-live', async (tx) => {
          const today = (await todaysOf(tx, accountId, ids, now)).filter(
            ({ row }) => !isWaiting(row) && !OVER.has(row.status),
          );
          const found: string[] = [];
          for (const { row } of today) found.push(await queueOf(tx, tenantId, row));
          return found;
        });
        return { name: '', queues: queues.map((queueId) => ({ tenantId, queueId })) };
      },
    );
    const queues = books.flatMap((b) => b.queues);
    if (queues.length === 0) throw new ApiError(409, 'not_today');
    return this.channels.token(accountId, queues);
  }
}
