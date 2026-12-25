// Keeps the published copies (ADR-0063; spec A-11a criterion 8): a change made here writes the
// clinic's copy at once, and any change made anywhere is on the page within 60 s, since a read
// that finds a copy older than FRESH_MS builds it again first. One build per clinic at a time in
// a process; a copy older than a minute is never answered.
import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PUBLIC_RULES } from '@shifa/contracts';
import {
  lookupPublicClinic,
  newerCopyOnly,
  publicAddress,
  publishedClinic,
  type ShifaDb,
} from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import { publicScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { describeError } from '../../platform/errors.ts';
import { ENTITLEMENTS, type EntitlementsPort } from '../entitlements/index.ts';
import { copyOf, PublishedCopy } from './copy.ts';
import { clinicFacts } from './facts.ts';

export const PUBLIC_BOOKING = 'public.booking';
/** Room to build within the minute the spec gives. */
const FRESH_MS = 45_000;

export interface FoundClinic {
  /** A stranger's: read only. */
  scope: RequestScope;
  /** The address now; `moved`: the asked one is an old one. */
  address: string;
  moved: boolean;
  copy: PublishedCopy;
  builtAt: Date;
}

@Injectable()
export class PublishedCopies {
  readonly #log = new Logger('PublicPage');
  readonly #building = new Map<string, Promise<Built>>();
  #after: ((tenantId: string) => Promise<void>) | undefined;

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(ENTITLEMENTS) private readonly entitlements: EntitlementsPort,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** What else follows a change of a clinic: the search over all clinics (doctor-index.ts). */
  afterRefresh(run: (tenantId: string) => Promise<void>): void {
    this.#after = run;
  }

  /** What the clinic holds now: the entitlement is read afresh, whichever process changed it. */
  async entitled(scope: RequestScope): Promise<boolean> {
    this.entitlements.invalidate(scope.tenantId);
    return (await this.entitlements.value(scope, PUBLIC_BOOKING)) === true;
  }

  /** The clinic of an address, or null for one nobody has (or had more than a year ago). */
  async find(address: string): Promise<FoundClinic | null> {
    const found = await lookupPublicClinic(this.db, address.toLowerCase());
    const now = this.clock.now().getTime();
    if (!found || (found.redirectsUntil && found.redirectsUntil.getTime() <= now)) return null;
    const scope = publicScope({ tenantId: found.clinicId, readOnly: true });
    const held = PublishedCopy.safeParse(found.copy?.content);
    const age = found.copy && held.success ? now - found.copy.builtAt.getTime() : null;
    const answer = (copy: PublishedCopy, builtAt: Date): FoundClinic => ({
      scope,
      address: found.address,
      moved: found.redirectsUntil !== null,
      copy,
      builtAt,
    });
    if (found.copy && held.success && age !== null && age < FRESH_MS) {
      return answer(held.data, found.copy.builtAt);
    }
    try {
      const built = await this.#build(publicScope({ tenantId: found.clinicId }));
      return answer(built.copy, built.at);
    } catch (err) {
      this.#log.warn({ err: describeError(err), tenantId: scope.tenantId }, 'copy not built');
      if (found.copy && held.success && age !== null && age < PUBLIC_RULES.freshSeconds * 1000) {
        return answer(held.data, found.copy.builtAt);
      }
      throw new ServiceUnavailableException();
    }
  }

  /** The page of a clinic known by a hold or an appointment, or null for one without an address. */
  async ofClinic(tenantId: string): Promise<FoundClinic | null> {
    const [row] = await this.tenants.read(publicScope({ tenantId, readOnly: true }), (tx) =>
      tx
        .select({ address: publicAddress.address })
        .from(publicAddress)
        .where(and(eq(publicAddress.clinicId, tenantId), isNull(publicAddress.redirectsUntil))),
    );
    return row ? this.find(row.address) : null;
  }

  /**
   * After a change of the clinic of `tenantId`. It never fails the change, which is saved: the next
   * read builds the copy.
   */
  async refresh(tenantId: string): Promise<void> {
    const scope = publicScope({ tenantId });
    try {
      // One already running may have read before the change.
      await this.#building.get(tenantId)?.catch(() => undefined);
      await this.#build(scope);
      await this.#after?.(tenantId);
    } catch (err) {
      this.#log.warn({ err: describeError(err), tenantId }, 'copy not built');
    }
  }

  #build(scope: RequestScope): Promise<Built> {
    const { tenantId } = scope;
    const running = this.#building.get(tenantId);
    if (running) return running;
    const build = this.#write(scope).finally(() => {
      if (this.#building.get(tenantId) === build) this.#building.delete(tenantId);
    });
    this.#building.set(tenantId, build);
    return build;
  }

  async #write(scope: RequestScope): Promise<Built> {
    const entitled = await this.entitled(scope);
    const at = this.clock.now();
    // One snapshot, so its parts agree; written after, unless a newer read was written meanwhile.
    const facts = await this.tenants.read(scope, (tx) => clinicFacts(tx, at, entitled));
    const copy = copyOf(facts);
    if (facts.page && facts.page.state !== 'never') {
      await this.tenants.run(scope, (tx) =>
        tx
          .insert(publishedClinic)
          .values({ clinicId: scope.tenantId, content: copy, builtAt: at })
          .onConflictDoUpdate({
            target: publishedClinic.clinicId,
            set: { content: copy, builtAt: at },
            setWhere: newerCopyOnly,
          }),
      );
    }
    return { copy, at };
  }
}

interface Built {
  copy: PublishedCopy;
  at: Date;
}
