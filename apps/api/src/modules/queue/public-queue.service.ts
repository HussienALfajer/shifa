// The public QR read (spec A-05 criterion 16; slice A-05-07; contract row "Public QR page"):
// no session, the ticket's token in the path. The address's read limit first (public-limit.ts;
// past 20 misses a miss answers 429, a found token still reads), then
// the format without the database: a server token (22 base64url characters) or an offline one
// (`p`, a local date, 22 characters); anything else 404. One lookup by the token's SHA-256 across
// clinics (queue_ticket_lookup, through @shifa/db's lookupTicket): unknown 404; past the end of
// its day 410 `expired`, and 404 two days after (the row is then due for deletion); both after
// that same single query, so neither costs more than the other. An offline token not yet synced:
// 404 `not_synced` on its day or the day after in any zone, else 410. A found token opens its
// clinic's scope (ticketScope) and reads the numbers (public-read.ts). The token is never logged.
import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PROVISIONAL_TICKET_TOKEN, type PublicQueueStatus, TICKET_TOKEN } from '@shifa/contracts';
import { lookupTicket, type ShifaDb } from '@shifa/db';
import { TenantDb, ticketScope } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { ApiError } from '../../platform/errors.ts';
import { FLAGS, type FlagClient, PUBLIC_QUEUE_FLAG } from '../flags/index.ts';
import { PublicQueueLimiter } from './public-limit.ts';
import { readPublicQueue } from './public-read.ts';
import { ticketTokenHash } from './ticket-token.ts';
import { TICKET_GRACE_MS } from './tickets.ts';

const HOUR_MS = 3_600_000;
const utcDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Where an offline token's date (YYYYMMDD) falls: `recent` when it is today or yesterday
 * somewhere (local dates run from UTC−12 to UTC+14, so from the UTC date 36 hours ago to the one
 * 14 hours ahead), `past` before, `future` after.
 */
function offlineDay(compact: string, now: number): 'recent' | 'past' | 'future' {
  const date = `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`;
  if (date > utcDate(now + 14 * HOUR_MS)) return 'future';
  return date >= utcDate(now - 36 * HOUR_MS) ? 'recent' : 'past';
}

@Injectable()
export class PublicQueueService {
  readonly #limits = new PublicQueueLimiter();

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FLAGS) private readonly flags: FlagClient,
  ) {}

  async read(token: string, ip: string): Promise<PublicQueueStatus> {
    const now = this.clock.now();
    const at = now.getTime();
    const key = this.#limits.keyOf(ip);
    const wait = this.#limits.read(key, at);
    if (wait !== null) throw ApiError.rateLimited(wait);
    // A miss past the address's 20 is answered 429; a found token is never refused for misses.
    const miss = (error: Error): never => {
      const blocked = this.#limits.miss(key, at);
      throw blocked === null ? error : ApiError.rateLimited(blocked);
    };
    const offline = PROVISIONAL_TICKET_TOKEN.exec(token);
    if (!offline && !TICKET_TOKEN.test(token)) return miss(new NotFoundException());
    const found = await lookupTicket(this.db, ticketTokenHash(token));
    if (!found) {
      if (!offline) return miss(new NotFoundException());
      // Not yet synced: no miss, its phone retries on its own.
      const day = offlineDay(offline[1] ?? '', at);
      if (day === 'recent') throw new ApiError(404, 'not_synced');
      // A day still to come is no ticket anyone printed.
      return miss(day === 'past' ? new ApiError(410, 'expired') : new NotFoundException());
    }
    const past = at - found.expiresAt.getTime();
    if (past >= TICKET_GRACE_MS) return miss(new NotFoundException());
    if (past >= 0) return miss(new ApiError(410, 'expired'));
    const scope = ticketScope({ tenantId: found.tenantId });
    // The kill switch: the page keeps its last numbers and says the update failed. A failed read
    // of the flag counts as off: a page turned off stays off, and in an outage 503 is the answer.
    if (!(await this.flags.getBooleanValue(PUBLIC_QUEUE_FLAG, false, scope))) {
      throw new ServiceUnavailableException();
    }
    // One snapshot: the card and the ticket's entry from the same moment (the read writes nothing).
    return this.tenants.read(scope, (tx) => readPublicQueue(tx, found, now));
  }
}
