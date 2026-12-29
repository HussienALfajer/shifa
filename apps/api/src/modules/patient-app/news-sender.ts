// Sends the app's own news (spec A-11b criteria 17, 18, 28, 29; ADR-0038; slice A-11b-04). Which clinics have
// some comes from a function that names ids only; each clinic's news is then taken in one transaction
// there, asked again whether it still stands, written to the inbox of whoever may see it, and pushed
// once that holds. A push that is lost is not repeated: the line is there. Two processes may look at
// once: the rows are locked, and a line is one for each source. Logs hold ids alone.
import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import {
  appNews,
  appointment,
  chartLink,
  clinicsWithAppNews,
  type ShifaDb,
  type Tx,
  tenant,
} from '@shifa/db';
import { and, asc, eq, inArray, lte } from 'drizzle-orm';
import { patientScope, TenantDb } from '../../access/index.ts';
import { knowsTeeth } from '../../config/patient-app.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { describeError } from '../../platform/errors.ts';
import { AppPapers } from '../clinical/index.ts';
import { AccountPushes, type InboxLine } from '../patient-account/index.ts';
import { damascusToday } from '../patients/index.ts';
import { myTurn } from '../queue/index.ts';
import { type Follower, followersOf, heardBy, readersOf } from './followers.ts';
import { type Later, type NewsIn, queuesMoved, timesToLeave } from './turn-news.ts';

/** Turns on the timer; without it only `run()` sends (tests). */
export const SEND_APP_NEWS = Symbol('SEND_APP_NEWS');

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const EVERY_MS = 2 * SECOND;
const CLINICS = 200;
const AT_ONCE = 4;
const PER_CLINIC = 200;

type NewsRow = typeof appNews.$inferSelect;
/** What to say and to whom; null: it no longer stands. */
interface Told {
  followers: Follower[];
  line: Pick<InboxLine, 'subject' | 'target'>;
  /** Only an app of these versions can open it (B-01-06). */
  shownBy?: ((version: string | null) => boolean) | undefined;
}

@Injectable()
export class NewsSender implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #log = new Logger('PatientApp');
  /** When the times to leave of a clinic were last looked at. */
  readonly #watched = new Map<string, number>();
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> | null = null;

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AccountPushes) private readonly pushes: AccountPushes,
    @Inject(AppPapers) private readonly papers: AppPapers,
    @Inject(SEND_APP_NEWS) private readonly isOn: boolean,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.isOn) return;
    this.#timer = setInterval(() => {
      // A run that takes longer than the pause is not joined by another.
      this.#running ??= this.run()
        .catch((err: unknown) => {
          this.#log.warn({ err: describeError(err) }, 'app news not sent');
        })
        .finally(() => {
          this.#running = null;
        });
    }, EVERY_MS);
    this.#timer.unref();
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.#timer);
    await this.#running;
  }

  /** One look at every clinic with news. */
  async run(): Promise<void> {
    const due = await clinicsWithAppNews(this.db, this.clock.now(), CLINICS);
    for (let i = 0; i < due.length; i += AT_ONCE) {
      await Promise.all(due.slice(i, i + AT_ONCE).map((tenantId) => this.#clinic(tenantId)));
    }
  }

  async #clinic(tenantId: string): Promise<void> {
    const now = this.clock.now();
    const watch = now.getTime() - (this.#watched.get(tenantId) ?? 0) >= MINUTE;
    if (watch) this.#watched.set(tenantId, now.getTime());
    try {
      const scope = patientScope({ tenantId, actor: 'system' });
      const later = await this.tenants.run(scope, (tx) => this.#take({ tx, tenantId, now }, watch));
      for (const send of later) send();
    } catch (err) {
      this.#log.warn({ err: describeError(err), tenantId }, 'app news of a clinic not sent');
    }
  }

  async #take(of: NewsIn, watch: boolean): Promise<Later[]> {
    const { tx, now } = of;
    const isDue = lte(appNews.dueAt, now);
    await tx.delete(appNews).where(lte(appNews.expiresAt, now));
    const moved = await tx
      .delete(appNews)
      .where(and(eq(appNews.kind, 'turn'), isDue))
      .returning({ queueId: appNews.queueId });
    const queues = new Set(moved.flatMap((r) => r.queueId ?? []));
    const later = await queuesMoved(of, queues, this.pushes);
    if (watch) await timesToLeave(of);
    const rows = await tx
      .select()
      .from(appNews)
      .where(isDue)
      .orderBy(asc(appNews.dueAt), asc(appNews.id))
      .limit(PER_CLINIC)
      .for('update', { skipLocked: true });
    if (rows.length === 0) return later;
    const [clinic] = await tx.select({ id: tenant.id, name: tenant.name }).from(tenant);
    if (!clinic) throw new Error('news without its clinic');
    const done: string[] = [];
    for (const row of rows) {
      try {
        // Its own savepoint, on the same connection: one that fails keeps none of the others waiting.
        const sent = await tx.transaction((own) =>
          this.#one({ ...of, tx: own as unknown as Tx }, clinic, row),
        );
        if (sent === 'later') continue;
        later.push(...sent);
        done.push(row.id);
      } catch (err) {
        const { tenantId, id } = row;
        this.#log.warn({ err: describeError(err), tenantId, newsId: id }, 'app news not sent');
        await this.#putOff(tx, row, now, MINUTE);
      }
    }
    if (done.length > 0) await tx.delete(appNews).where(inArray(appNews.id, done));
    return later;
  }

  async #putOff(tx: Tx, { id }: NewsRow, now: Date, ms: number): Promise<void> {
    await tx
      .update(appNews)
      .set({ dueAt: new Date(now.getTime() + ms) })
      .where(eq(appNews.id, id));
  }

  /** The lines of one piece of news, and its pushes for later; `later`: its paper is not made yet. */
  async #one(of: NewsIn, clinic: InboxLine['clinic'], row: NewsRow): Promise<Later[] | 'later'> {
    const { kind: event, accountId, appointmentId, releaseId } = row;
    if (event === 'turn') return [];
    const told = await this.#told(of, row);
    if (told === 'later') return 'later';
    if (told === null) return [];
    const followers = told.followers.filter((f) => accountId === null || f.accountId === accountId);
    const reach = await this.pushes.reach(followers.map((f) => f.accountId));
    const about = {
      subject: appointmentId
        ? `turn_${appointmentId}`
        : `${event}_${releaseId ?? row.linkId ?? row.id}`,
      endsAt: row.expiresAt,
      ...(appointmentId ? { appointmentId } : {}),
      ...(releaseId ? { paperId: releaseId } : {}),
    };
    const later: Later[] = [];
    for (const follower of followers) {
      const account = reach.get(follower.accountId);
      // An account that is being deleted hears nothing.
      if (!account) continue;
      const { shownBy } = told;
      // A line that opens nothing on any of its phones is no news.
      if (shownBy && !account.appVersions.some(shownBy)) continue;
      const devices = heardBy(account.devices, row.tenantId, follower.sessionId).filter(
        (d) => shownBy?.(d.appVersion) ?? true,
      );
      if (event === 'turn_over') {
        later.push(() => {
          this.pushes.hint(devices, event, about);
        });
        continue;
      }
      const { personId } = follower;
      const line = { ...told.line, sourceId: row.id, event, personId, clinic };
      const id = await this.pushes.line(follower.accountId, line);
      const to = event === 'leave_now' ? devices.filter((d) => d.leaveNow) : devices;
      later.push(() => {
        this.pushes.tell(to, id, event, about);
      });
    }
    return later;
  }

  async #told(of: NewsIn, row: NewsRow): Promise<Told | 'later' | null> {
    if (row.appointmentId !== null) return this.#turn(of, row, row.appointmentId);
    if (row.releaseId !== null) return this.#paper(of, row, row.releaseId);
    if (row.linkId === null) return null;
    const [link] = await of.tx.select().from(chartLink).where(eq(chartLink.id, row.linkId));
    if (!link || row.accountId === null) return null;
    // The holder hears of another's link to their chart: it is their own person that it is about.
    const own = link.accountId === row.accountId ? link : await this.#own(of.tx, row, link);
    if (!own) return null;
    const { accountId, personId } = own;
    const target = { kind: 'person' as const, id: personId };
    const follower = { accountId, personId, sessionId: null };
    return { followers: [follower], line: { subject: null, target } };
  }

  async #own(tx: Tx, { accountId }: NewsRow, { patientId }: typeof chartLink.$inferSelect) {
    if (accountId === null) return undefined;
    const [own] = await tx
      .select()
      .from(chartLink)
      .where(and(eq(chartLink.patientId, patientId), eq(chartLink.accountId, accountId)))
      .orderBy(asc(chartLink.createdAt))
      .limit(1);
    return own;
  }

  /** The turn as it is now: a call that was undone, or a distance that is behind, is not told. */
  async #turn({ tx, tenantId, now }: NewsIn, row: NewsRow, id: string): Promise<Told | null> {
    const followers = (await followersOf(tx, [id])).get(id) ?? [];
    if (followers.length === 0) return null;
    const target = { kind: 'appointment' as const, id };
    if (row.kind === 'turn_over') return { followers, line: { subject: null, target } };
    const [visit] = await tx.select().from(appointment).where(eq(appointment.id, id));
    const turn = visit && (await myTurn(tx, tenantId, visit, now));
    if (!turn) return null;
    const { state, yours, startsAt, room: destination } = turn;
    const number = yours === null ? {} : { number: yours };
    if (row.kind === 'turn_called') {
      if (state !== 'called') return null;
      return { followers, line: { subject: { ...number, destination }, target } };
    }
    if (state !== 'before_arrival' && (state !== 'waiting' || row.kind === 'leave_now'))
      return null;
    const ahead = row.ahead === null ? {} : { ahead: row.ahead };
    return { followers, line: { subject: { startsAt, ...number, ...ahead }, target } };
  }

  /** Once its file can be opened, to those who have not opened it; never what kind it is. */
  async #paper(of: NewsIn, row: NewsRow, id: string): Promise<Told | 'later' | null> {
    const { tx, now } = of;
    const shown = async (accountId: string) =>
      (await this.papers.list(tx, accountId, [id])).find((p) => p.head.state === 'valid');
    // Any id reads the same paper; whose it is comes from it.
    const paper = await shown(id);
    if (!paper) return null;
    if (!(await this.papers.isStored(tx, paper))) {
      const waited = now.getTime() - row.createdAt.getTime();
      await this.#putOff(tx, row, now, waited < 10 * MINUTE ? 30 * SECOND : 10 * MINUTE);
      return 'later';
    }
    const today = damascusToday({ now: () => now });
    const followers: Follower[] = [];
    for (const reader of await readersOf(tx, paper.patientId, today)) {
      if ((await shown(reader.accountId))?.head.isNew) followers.push(reader);
    }
    const line = { subject: null, target: { kind: 'paper' as const, id } };
    return { followers, line, shownBy: paper.head.kind === 'teeth' ? knowsTeeth : undefined };
  }
}
