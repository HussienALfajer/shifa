// The clinic's home page in one answer (spec A-13 criteria 1–6, 9, 14, 23–28, 31, 32; slice A-13-02):
// the member's day and what waits for them, as counts. Everything is read in one snapshot, each part
// under its own savepoint, so one that cannot be read is named in `failed` and the others stay. The
// no-shows that are due are written before, as the board does; nothing else is.
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Home, HomeItem, HomePart } from '@shifa/contracts';
import { branch, type Tx } from '@shifa/db';
import { asc } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError, errorClass } from '../../platform/errors.ts';
import { NeedsMovingService } from '../appointments/index.ts';
import { FollowUpRemindersService, TasksService } from '../messaging/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { type DayFigures, QueueFigures } from '../queue/index.ts';
import { PLAIN } from '../reports/index.ts';
import { DEFAULT_TIME_ZONE, memberOfUser, todayIn } from '../scheduling/index.ts';
import {
  billingOf,
  figuresOf,
  linesOf,
  mainOf,
  minePlaces,
  type OfBranches,
  queuePlaces,
  receivedOf,
  secondOf,
  totalBilling,
  totalOf,
} from './home-day.ts';
import { type Place, type Reader, rolesIn, type Who } from './home-reader.ts';
import { setupOf } from './home-setup.ts';
import { type Lists, planAnswersOf, waitingOf } from './home-waiting.ts';

/** A page asks once a minute, and again on return: this is only for what is no page. */
const READS = { max: 60, windowMs: 60_000 };

const PARTS: readonly HomePart[] = [
  ...(['mine', 'queue', 'billing', 'waiting', 'plan_answers', 'branches', 'setup'] as const),
];

/** `null`: it could not be read. */
type Part = <T>(name: HomePart, read: (tx: Tx) => Promise<T>) => Promise<T | null>;

@Injectable()
export class HomeService {
  readonly #log = new Logger('Home');
  readonly #lists: Lists;
  readonly #reads: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(QueueFigures) private readonly queue: QueueFigures,
    @Inject(NeedsMovingService) moving: NeedsMovingService,
    @Inject(TasksService) tasks: TasksService,
    @Inject(FollowUpRemindersService) followUps: FollowUpRemindersService,
  ) {
    this.#reads = new MemberLimit(READS, clock);
    this.#lists = { moving, tasks, followUps };
  }

  async read(who: Who, asked: string | undefined, requestId: string): Promise<Home> {
    if (!this.#reads.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const reader = await this.tenants.run(who.scope, (tx) => this.#reader(tx, who, asked));
    const failed = new Set<HomePart>();
    await this.#sweep(reader, requestId, failed);
    return this.tenants.read(who.scope, async (tx) => {
      await tx.execute(PLAIN);
      const part: Part = async (name, read) => {
        if (failed.has(name)) return null;
        try {
          return await tx.transaction((sp) => read(sp as unknown as Tx));
        } catch (err) {
          this.#failed(name, err, failed);
          return null;
        }
      };
      return this.#answer(reader, asked ?? who.scope.branchId, failed, part);
    });
  }

  /** The branches the member covers, or the one asked for among them (403 `branch_not_held`). */
  async #reader(tx: Tx, who: Who, asked: string | undefined): Promise<Reader> {
    const rows = await tx
      .select({
        id: branch.id,
        name: branch.name,
        timeZone: branch.timeZone,
        archivedAt: branch.archivedAt,
      })
      .from(branch)
      .orderBy(asc(branch.createdAt), asc(branch.id));
    const known: Place[] = rows.map(({ archivedAt, ...b }) => ({
      ...b,
      archived: archivedAt !== null,
    }));
    const held = known.filter((b) => !b.archived && rolesIn(who, b.id).size > 0);
    const one = asked ?? who.scope.branchId;
    const places = one === null ? held : held.filter((b) => b.id === one);
    if (places.length === 0) throw new ApiError(403, 'branch_not_held');
    // A clinic left with one active branch has no «كل الفروع»: what waits in the others is said here.
    const every = one === null || known.filter((b) => !b.archived).length === 1;
    return {
      who,
      places,
      archived: every ? known.filter((b) => b.archived) : [],
      me: await memberOfUser(tx, who.scope.userId),
      now: this.clock.now(),
      clock: this.clock,
    };
  }

  /** A queue whose due no-shows could not be written is not shown as if it were up to date. */
  async #sweep(r: Reader, requestId: string, failed: Set<HomePart>): Promise<void> {
    const blocks = [
      ['mine', minePlaces(r)],
      ['queue', queuePlaces(r)],
    ] as const;
    const swept = new Set<string>();
    for (const [name, places] of blocks) {
      for (const { id } of places) {
        if (swept.has(id) || failed.has(name)) continue;
        try {
          await this.queue.sweep(r.who, id, requestId);
          swept.add(id);
        } catch (err) {
          this.#failed(name, err, failed);
        }
      }
    }
  }

  #failed(name: HomePart, err: unknown, failed: Set<HomePart>): void {
    failed.add(name);
    // Class and SQLSTATE only: a message may quote a row.
    this.#log.error({ part: name, err: errorClass(err) }, 'home part failed');
  }

  async #answer(
    r: Reader,
    branchId: string | null,
    failed: Set<HomePart>,
    part: Part,
  ): Promise<Home> {
    const none: OfBranches<DayFigures> = new Map();
    const mine = (await part('mine', (tx) => figuresOf(tx, r, this.queue, 'mine'))) ?? none;
    const whole = (await part('queue', (tx) => figuresOf(tx, r, this.queue, 'queue'))) ?? none;
    // Held to their own patients everywhere, the branch's queue is `mine` again.
    const again = mine.size > 0 && [...whole.values()].every((f) => f.own);
    const queue = again ? none : whole;
    const billing = (await part('billing', (tx) => billingOf(tx, r))) ?? new Map();
    const waiting: HomeItem[] | null = await part('waiting', (tx) => waitingOf(tx, r, this.#lists));
    const planAnswers = await part('plan_answers', (tx) => planAnswersOf(tx, r));
    const several = branchId === null && r.places.length > 1;
    // A line stands on the figures above: without them it would say nobody is there.
    if (several && (['mine', 'queue', 'billing'] as const).some((name) => failed.has(name))) {
      failed.add('branches');
    }
    const lines = several
      ? await part('branches', (tx) =>
          linesOf(tx, r, this.queue, { queue, mine, billing, waiting }),
        )
      : null;
    const setup = await part('setup', (tx) => setupOf(tx, r));
    const [first] = r.places;
    const timeZone = first?.timeZone ?? DEFAULT_TIME_ZONE;
    return {
      branchId,
      day: todayIn(timeZone, { now: () => r.now }),
      timeZone,
      generatedAt: r.now.toISOString(),
      main: mainOf(r),
      second: secondOf(r),
      mine: totalOf(mine, 'mine'),
      queue: totalOf(queue, 'queue'),
      billing: totalBilling(billing),
      received: receivedOf(r),
      waiting: waiting ?? [],
      planAnswers,
      branches: lines ?? [],
      setup,
      failed: PARTS.filter((name) => failed.has(name)),
    };
  }
}
