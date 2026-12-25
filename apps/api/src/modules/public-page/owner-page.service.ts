// «الصفحة العامة» of the owner (spec A-11a criteria 7 to 10, 13, 42 to 44, 46, 61; the screen
// contract's rows of `A11PublicPage` and `A11Poster`; slice A-11a-02). A saved change is on the page
// at once: the clinic's copy is written after its transaction. The address is chosen once; later the
// platform alone changes it (clinic-address.service.ts). Audit rows hold ids, flags and versions:
// never the address, a price or a text.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AddressAnswer,
  addressProblem,
  cleanAddress,
  type HideDoctorPartsRequest,
  type PublicPage,
  type PublicPageDoctor,
  type PublicPageFigures,
  type PublicPoster,
  type PublishPageRequest,
  type SetDoctorFeeRequest,
  type StopPageRequest,
} from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  branch,
  publicAddress,
  publicPage,
  publicVisitDaily,
  type Tx,
} from '@shifa/db';
import { desc, eq, isNull, sum } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { onlineFigures, onlineUpcoming } from '../appointments/index.ts';
import { sendPlaces } from '../branches/index.ts';
import { PublishedCopies } from './copies.service.ts';
import { copyOf, doctorSlug } from './copy.ts';
import { type ClinicFacts, clinicFacts, clinicPhone, type DoctorFacts } from './facts.ts';
import { feeAcross } from './fees.ts';
import { listingOf, pageChecks } from './listing.ts';
import { type Command, pageForChange, saveListing, savePage } from './page-store.ts';
import { PublicSiteLimiter } from './public-limits.ts';
import { BOOKING_WEB_URL } from './site-origin.ts';

type AddressRow = Pick<
  typeof publicAddress.$inferSelect,
  'address' | 'redirectsUntil' | 'changedAt'
>;
type Data = Record<string, string | number | boolean | null>;

/** The clinic's addresses, its own now and the last one it left. */
export async function addressesOf(
  tx: Tx,
  tenantId: string,
  now: Date,
): Promise<{ current: string | null; left: AddressRow | null }> {
  const rows = await tx
    .select({
      address: publicAddress.address,
      redirectsUntil: publicAddress.redirectsUntil,
      changedAt: publicAddress.changedAt,
    })
    .from(publicAddress)
    .where(eq(publicAddress.clinicId, tenantId))
    .orderBy(desc(publicAddress.changedAt));
  return {
    current: rows.find((r) => r.redirectsUntil === null)?.address ?? null,
    left: rows.find((r) => r.redirectsUntil !== null && r.redirectsUntil > now) ?? null,
  };
}

function doctorView(facts: ClinicFacts, doctor: DoctorFacts): PublicPageDoctor {
  const { memberId, name, profile, row, weeks } = doctor;
  const serviceId = row?.feeServiceId ?? null;
  const branches = facts.branches.filter((b) => weeks.some((w) => w.branchId === b.id));
  const shown = feeAcross(
    facts.prices,
    serviceId,
    branches.map((b) => b.id),
  );
  return {
    memberId,
    name,
    specialty: profile?.approvedSpecialty ?? null,
    slug: row ? doctorSlug(row.number) : null,
    branches: branches.map((b) => ({ id: b.id, name: b.name })),
    listing: listingOf(facts, doctor),
    fee: { serviceId, fell: serviceId !== null && !facts.prices.get(serviceId)?.active, shown },
    hidden: { photo: row?.hidePhoto ?? false, text: row?.hideText ?? false },
    hasPhoto: (profile?.photoId ?? null) !== null,
    text: profile?.bio ?? null,
  };
}

@Injectable()
export class OwnerPageService {
  readonly #limits = new PublicSiteLimiter();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BOOKING_WEB_URL) private readonly site: string,
  ) {}

  async read(scope: RequestScope): Promise<PublicPage> {
    const entitled = await this.copies.entitled(scope);
    return this.tenants.run(scope, (tx) => this.#view(tx, scope, entitled));
  }

  async #view(tx: Tx, { tenantId }: RequestScope, entitled: boolean): Promise<PublicPage> {
    const now = this.clock.now();
    const facts = await clinicFacts(tx, now, entitled);
    const { current, left } = await addressesOf(tx, tenantId, now);
    return {
      state: facts.page?.state ?? 'never',
      address: current,
      site: this.site,
      movedFrom:
        left?.changedAt && left.redirectsUntil
          ? {
              address: left.address,
              at: left.changedAt.toISOString(),
              redirectsUntil: left.redirectsUntil.toISOString(),
            }
          : null,
      checks: pageChecks(facts),
      doctors: facts.doctors.map((d) => doctorView(facts, d)),
      services: [...facts.prices.values()]
        .filter((p) => p.active)
        .map((p) => ({
          id: p.id,
          name: p.name,
          amount: String(p.priceMinor),
          currency: p.currency,
        })),
      onlineBookings: await onlineUpcoming(tx, now),
      version: facts.page?.version ?? 0,
    };
  }

  /** While typing (criterion 7): counted per member, since it says which addresses are taken. */
  async checkAddress(scope: RequestScope, typed: string): Promise<AddressAnswer> {
    this.#limits.take('addressChecks', `${scope.tenantId} ${scope.userId}`, this.clock.now());
    const address = cleanAddress(typed);
    const problem = addressProblem(address);
    if (problem) return { address, free: false, reason: problem };
    const [held] = await this.tenants.run(scope, (tx) =>
      tx
        .select({ clinicId: publicAddress.clinicId, until: publicAddress.redirectsUntil })
        .from(publicAddress)
        .where(eq(publicAddress.address, address)),
    );
    const mine = held?.clinicId === scope.tenantId && held.until === null;
    return held && !mine
      ? { address, free: false, reason: 'taken' }
      : { address, free: true, reason: null };
  }

  /** Publishes the page, the first time with its address (criteria 7, 42). */
  publish(
    scope: RequestScope,
    { address: typed, ...command }: PublishPageRequest,
    requestId: string,
  ): Promise<PublicPage> {
    return this.#change(scope, command, requestId, async (tx, entitled) => {
      const now = this.clock.now();
      const { current } = await addressesOf(tx, scope.tenantId, now);
      const address = typed === undefined ? null : cleanAddress(typed);
      const problem = current ? null : addressProblem(address ?? '');
      if (current && address !== null && address !== current) {
        throw new ApiError(409, 'address_fixed');
      }
      if (problem) {
        throw new RequestValidationError([
          { path: 'body.address', code: 'custom', reason: problem },
        ]);
      }
      const facts = await clinicFacts(tx, now, entitled);
      const checks = pageChecks(facts);
      if (checks.some((c) => !c.ok)) {
        const error = new ApiError(409, 'not_ready');
        error.figures = { pageChecks: checks };
        throw error;
      }
      if (!current && address !== null) {
        const taken = await tx
          .insert(publicAddress)
          .values({ address, clinicId: scope.tenantId })
          .onConflictDoNothing({ target: publicAddress.address })
          .returning({ address: publicAddress.address });
        if (taken.length === 0) throw new ApiError(409, 'address_taken');
      }
      const first = facts.page?.firstPublishedAt ?? null;
      const again = facts.page?.state === 'published' ? facts.page.publishedAt : null;
      await savePage(tx, scope, command, now, {
        state: 'published',
        firstPublishedAt: first ?? now,
        publishedAt: again ?? now,
      });
      if (first === null) {
        // Every branch with an address goes to the platform's look (criterion 50).
        const rows = await tx.select().from(branch).where(isNull(branch.archivedAt));
        const placed = rows.filter((b) => (b.address ?? '').trim() !== '');
        await sendPlaces(tx, scope, placed, now);
      }
      return { event: 'public_page.published', targetId: scope.tenantId, data: { first: !first } };
    });
  }

  /** The page gives the phone only; bookings and the address stay (criterion 43). */
  stop(scope: RequestScope, command: StopPageRequest, requestId: string): Promise<PublicPage> {
    return this.#change(scope, command, requestId, async (tx) => {
      const [page] = await tx.select().from(publicPage);
      if (page?.state !== 'published') throw new ApiError(409, 'not_published');
      await savePage(tx, scope, command, this.clock.now(), {
        state: 'stopped',
        firstPublishedAt: page.firstPublishedAt,
        publishedAt: page.publishedAt,
      });
      return { event: 'public_page.stopped', targetId: scope.tenantId, data: {} };
    });
  }

  /** Which service's price is shown for the doctor, or none (criterion 10). */
  fee(
    scope: RequestScope,
    memberId: string,
    { serviceId, ...command }: SetDoctorFeeRequest,
    requestId: string,
  ): Promise<PublicPage> {
    return this.#doctorChange(scope, memberId, command, requestId, (facts) => {
      if (serviceId !== null && !facts.prices.get(serviceId)?.active) {
        throw new RequestValidationError([
          { path: 'body.serviceId', code: 'custom', reason: 'not_offered' },
        ]);
      }
      return {
        event: 'public_page.fee_changed',
        set: { feeServiceId: serviceId },
        data: { serviceId },
      };
    });
  }

  /** Hides or shows the doctor's photo or text here; the doctor's own stay (criterion 9). */
  hidden(
    scope: RequestScope,
    memberId: string,
    { photo, text, ...command }: HideDoctorPartsRequest,
    requestId: string,
  ): Promise<PublicPage> {
    return this.#doctorChange(scope, memberId, command, requestId, () => ({
      event: 'public_page.parts_hidden',
      set: { hidePhoto: photo, hideText: text },
      data: { photo, text },
    }));
  }

  /** Counts since the first publishing (criterion 61), and nobody's name. */
  figures(scope: RequestScope): Promise<PublicPageFigures> {
    return this.tenants.run(scope, async (tx) => {
      const [page] = await tx.select({ since: publicPage.firstPublishedAt }).from(publicPage);
      const [row] = await tx
        .select({ visits: sum(publicVisitDaily.visits) })
        .from(publicVisitDaily);
      return {
        since: page?.since?.toISOString() ?? null,
        visits: Number(row?.visits ?? 0),
        ...(await onlineFigures(tx)),
      };
    });
  }

  /** What the poster prints (criterion 13): only what the page shows. */
  async poster(scope: RequestScope): Promise<PublicPoster> {
    const entitled = await this.copies.entitled(scope);
    return this.tenants.run(scope, async (tx) => {
      const now = this.clock.now();
      const facts = await clinicFacts(tx, now, entitled);
      const { current } = await addressesOf(tx, scope.tenantId, now);
      const copy = copyOf(facts);
      if (copy.state !== 'published' || !current) throw new ApiError(409, 'not_published');
      return {
        address: current,
        site: this.site,
        clinicName: facts.name,
        phone: clinicPhone(facts),
        doctors: copy.doctors
          .filter((d) => !d.halted)
          .map(({ slug, name, specialty }) => ({ slug, name, specialty })),
      };
    });
  }

  #doctorChange(
    scope: RequestScope,
    memberId: string,
    command: Command,
    requestId: string,
    decide: (facts: ClinicFacts) => {
      event: AuditEventName;
      set: Parameters<typeof saveListing>[3];
      data: Data;
    },
  ): Promise<PublicPage> {
    return this.#change(scope, command, requestId, async (tx, entitled) => {
      const now = this.clock.now();
      const facts = await clinicFacts(tx, now, entitled);
      if (!facts.doctors.some((d) => d.memberId === memberId)) throw new NotFoundException();
      const { event, set, data } = decide(facts);
      await saveListing(tx, scope, memberId, set, now);
      await savePage(tx, scope, command, now);
      return { event, targetId: memberId, data };
    });
  }

  /** One change: replayed, stale, or done with its audit row; then the copy is written. */
  async #change(
    scope: RequestScope,
    command: Command,
    requestId: string,
    work: (
      tx: Tx,
      entitled: boolean,
    ) => Promise<{ event: AuditEventName; targetId: string; data: Data }>,
  ): Promise<PublicPage> {
    const entitled = await this.copies.entitled(scope);
    const saved = await this.tenants.run(scope, async (tx) => {
      const { replayed } = await pageForChange(tx, scope, command);
      if (!replayed) {
        const { event, targetId, data } = await work(tx, entitled);
        await tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId,
          event,
          requestId,
          data: { version: command.expectVersion + 1, ...data },
        });
      }
      return this.#view(tx, scope, entitled);
    });
    await this.copies.refresh(scope.tenantId);
    return saved;
  }
}
