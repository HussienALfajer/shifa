// The public site's reads (spec A-11a criteria 7 to 11, 14, 15, 30, 31, 43, 44, 54, 56, 61; ADR-0063;
// slice A-11a-02): no session, no cookie. An address leads to the clinic's published copy; only
// free times, types and a photo's bytes open the clinic's own scope, which then reads no person.
// An address nobody has, a clinic never published and a doctor not listed are the same 404.
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type {
  PublicClinic,
  PublicDoctorPage,
  PublicFreeTime,
  PublicNextList,
  PublicType,
  PublicTypeList,
} from '@shifa/contracts';
import { PUBLIC_RULES } from '@shifa/contracts';
import { doctorPhoto, publicVisitDaily } from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { publicScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError, describeError, MovedPermanently } from '../../platform/errors.ts';
import { shownPrices } from '../billing/index.ts';
import { addDays, DEFAULT_TIME_ZONE, offeredTypes, todayIn } from '../scheduling/index.ts';
import { type FoundClinic, PublishedCopies } from './copies.service.ts';
import type { CopyBranch, CopyDoctor } from './copy.ts';
import { typeFeeOf } from './fees.ts';
import { freeDay, nearestOf } from './online-times.ts';
import { PublicSiteLimiter } from './public-limits.ts';
import { ruleOf, rulesOf, takesOnline } from './rule-store.ts';
import { PublicTimes } from './times.service.ts';
import { branchesOf, clinicView, doctorPageView, nextView, type Site } from './views.ts';

/** Programs that open a page without a person: crawlers, link previews, monitors. */
const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|viber|skype|curl|wget|python|java\/|go-http|headless|lighthouse|monitor|uptime/i;

/** «أول زيارة», «مريض جديد»; not «أولاد» or «تجديد». */
const FIRST = /(?<!\p{L})(?:(?:ال)?(?:[أا]ول|[أا]ولى|جديد|جديدة)|first|new)(?!\p{L})/iu;

/** What a type's own name says it is for; its words are the clinic's (contract: `hint`). */
export function hintOf(name: string): PublicType['hint'] {
  if (/مراجع|متابع|follow|control/iu.test(name)) return 'follow_up';
  return FIRST.test(name) ? 'first' : null;
}

interface At {
  address: string;
  slug: string;
}

@Injectable()
export class PublicSiteService {
  readonly #limits = new PublicSiteLimiter();
  readonly #log = new Logger('PublicPage');

  constructor(
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(PublicTimes) private readonly times: PublicTimes,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** 429 for a network that asked too much. */
  limit(kind: 'reads' | 'times' | 'tiles' | 'visits', ip: string): void {
    this.#limits.take(kind, this.#limits.keyOf(ip), this.clock.now());
  }

  async clinic(address: string, ip: string): Promise<PublicClinic> {
    this.limit('reads', ip);
    const found = await this.#found(address, ip);
    // Relative: whichever prefix the API stands behind.
    if (found.moved) throw new MovedPermanently(found.address);
    return clinicView(await this.#site(found));
  }

  async next(address: string, ip: string): Promise<PublicNextList> {
    this.limit('reads', ip);
    return nextView(await this.#site(await this.#published(address, ip)));
  }

  async doctor(at: At, branch: string | undefined, ip: string): Promise<PublicDoctorPage> {
    this.limit('reads', ip);
    const found = await this.#published(at.address, ip);
    const doctor = doctorOf(found, at.slug);
    return doctorPageView(await this.#site(found), doctor, branchOf(found, doctor, branch));
  }

  async photo(at: At, photoId: string, ip: string): Promise<Buffer> {
    this.limit('reads', ip);
    const found = await this.#published(at.address, ip);
    if (doctorOf(found, at.slug).photoId !== photoId) throw new NotFoundException();
    const [row] = await this.tenants.run(found.scope, (tx) =>
      tx.select({ bytes: doctorPhoto.bytes }).from(doctorPhoto).where(eq(doctorPhoto.id, photoId)),
    );
    if (!row) throw new NotFoundException();
    return row.bytes;
  }

  /** The types taken online in the branch, each with its own price (criteria 54, 56). */
  async types(at: At, branch: string | undefined, ip: string): Promise<PublicTypeList> {
    this.limit('reads', ip);
    const { found, doctor, place } = await this.#online(at, branch, ip);
    return this.tenants.read(found.scope, async (tx) => {
      const offered = (await offeredTypes(tx))(doctor.memberId);
      const held = doctor.branches.find((b) => b.id === place.id);
      const rows = await rulesOf(tx, held ? [held.scheduleId] : []);
      const rule = ruleOf(rows.get(held?.scheduleId ?? ''), offered);
      if (!takesOnline(rule)) throw new ApiError(409, 'online_off');
      const prices = await shownPrices(tx);
      return {
        items: offered
          .filter((t) => rule.typeIds.includes(t.id))
          .map((t) => ({
            id: t.id,
            name: t.name,
            minutes: t.durationMinutes,
            hint: hintOf(t.name),
            fee: typeFeeOf(prices, held?.fee.kind === 'service', t.defaultServiceId, place.id),
            bring: t.bring,
          })),
      };
    });
  }

  /** A type's times and numbers under the rule as it stands now (criteria 14, 15, 64). */
  async freeTime(
    at: At,
    query: {
      branch?: string | undefined;
      typeId: string;
      from: string;
      days?: number | undefined;
    },
    ip: string,
  ): Promise<PublicFreeTime> {
    this.limit('times', ip);
    const { found, doctor, place } = await this.#online(at, query.branch, ip);
    return this.tenants.read(found.scope, async (tx) => {
      const held = doctor.branches.find((b) => b.id === place.id);
      const rows = await rulesOf(tx, held ? [held.scheduleId] : []);
      const offered = (await offeredTypes(tx))(doctor.memberId);
      const rule = ruleOf(rows.get(held?.scheduleId ?? ''), offered);
      if (!takesOnline(rule)) throw new ApiError(409, 'online_off');
      const times = await this.times.ofType(tx, found.scope, doctor, place, query.typeId, rule);
      if (!times) {
        throw new RequestValidationError([
          { path: 'query.typeId', code: 'custom', reason: 'not_offered' },
        ]);
      }
      const { today, until } = times.offer;
      const from = query.from > today ? query.from : today;
      const days = [];
      const last = addDays(from, (query.days ?? PUBLIC_RULES.freeDays) - 1);
      for (let date = from; date <= last && date <= until; date = addDays(date, 1)) {
        days.push(freeDay(times, date));
      }
      return {
        timeZone: place.timeZone,
        days,
        nearest: nearestOf(times),
        searchedUntil: until,
      };
    });
  }

  /** One more visit today; nothing of the visitor is read but the program's name (criterion 61). */
  async visit(address: string, ip: string, userAgent: string | null): Promise<void> {
    this.limit('visits', ip);
    const found = await this.#published(address, ip);
    if (!userAgent || BOT.test(userAgent)) return;
    const day = todayIn(found.copy.branches[0]?.timeZone ?? DEFAULT_TIME_ZONE, this.clock);
    // The one write a stranger causes: a number.
    const { tenantId } = found.scope;
    await this.tenants.run(publicScope({ tenantId }), (tx) =>
      tx
        .insert(publicVisitDaily)
        .values({ tenantId, day, visits: 1 })
        .onConflictDoUpdate({
          target: [publicVisitDaily.tenantId, publicVisitDaily.day],
          set: { visits: sql`${publicVisitDaily.visits} + 1` },
        }),
    );
  }

  async #found(address: string, ip: string): Promise<FoundClinic> {
    const found = await this.copies.find(address);
    if (found) return found;
    this.#limits.take('misses', this.#limits.keyOf(ip), this.clock.now());
    throw new NotFoundException();
  }

  /** The reads under a page: 404 while it is stopped; an old address serves the clinic itself. */
  async #published(address: string, ip: string): Promise<FoundClinic> {
    const found = await this.#found(address, ip);
    if (found.copy.state !== 'published') throw new NotFoundException();
    return found;
  }

  async #site(found: FoundClinic): Promise<Site> {
    const { scope, address, copy, builtAt } = found;
    if (copy.state === 'stopped') return { address, copy, builtAt, times: null };
    try {
      return { address, copy, builtAt, times: await this.times.ofClinic(scope, copy, builtAt) };
    } catch (err) {
      // The page stands without its times.
      this.#log.warn({ err: describeError(err), tenantId: scope.tenantId }, 'times not read');
      return { address, copy, builtAt, times: null };
    }
  }

  /** A doctor who may be booked online and the branch: 400 `branch_required`, 409 `online_off`. */
  async #online(
    at: At,
    branch: string | undefined,
    ip: string,
  ): Promise<{ found: FoundClinic; doctor: CopyDoctor; place: CopyBranch }> {
    const found = await this.#published(at.address, ip);
    const doctor = doctorOf(found, at.slug);
    if (doctor.halted) throw new ApiError(409, 'online_off');
    const place = branchOf(found, doctor, branch);
    if (!place) throw new ApiError(400, 'branch_required');
    return { found, doctor, place };
  }
}

function doctorOf({ copy }: FoundClinic, slug: string): CopyDoctor {
  const doctor = copy.doctors.find((d) => d.slug === slug);
  if (!doctor) throw new NotFoundException();
  return doctor;
}

/** The chosen branch, or the only one; null when there is one to choose. */
function branchOf(
  found: FoundClinic,
  doctor: CopyDoctor,
  slug: string | undefined,
): CopyBranch | null {
  const branches = branchesOf(found, doctor);
  if (slug === undefined) return branches.length === 1 ? (branches[0] ?? null) : null;
  const branch = branches.find((b) => b.slug === slug);
  if (!branch) throw new NotFoundException();
  return branch;
}
