// «أدويتي المفضلة» (spec A-08 criteria 4, 42; slice A-08-02): the drugs a doctor starred in this
// clinic, each with the dose they usually write. A member's own; nobody else reads them. A favourite
// stays when the platform's list is hidden, and is marked when a newer list or the clinic put its
// drug away.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  Dose,
  DRUG_RULES,
  type FavouriteDrug,
  type FavouriteDrugParams,
  type FavouriteDrugs,
} from '@shifa/contracts';
import { clinicDrug, doctorDrugFavourite, type Tx } from '@shifa/db';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';
import {
  clinicView,
  DRUG_LISTS,
  type DrugLists,
  givenDrug,
  type PlatformDrugs,
  platformDrugOf,
  platformDrugs,
} from './drug-list.ts';

/** The member's favourites, the newest first. */
export async function favouritesOf(
  tx: Tx,
  memberId: string,
  lists: DrugLists,
  platform: Pick<PlatformDrugs, 'newest'>,
): Promise<FavouriteDrug[]> {
  const rows = await tx
    .select({ favourite: doctorDrugFavourite, own: clinicDrug })
    .from(doctorDrugFavourite)
    .leftJoin(
      clinicDrug,
      and(
        eq(clinicDrug.tenantId, doctorDrugFavourite.tenantId),
        eq(clinicDrug.id, doctorDrugFavourite.clinicDrugId),
      ),
    )
    .where(eq(doctorDrugFavourite.memberId, memberId))
    .orderBy(desc(doctorDrugFavourite.createdAt), desc(doctorDrugFavourite.id));
  return rows.map(({ favourite: { drugId, dose }, own }) => ({
    drug: own ? clinicView(own) : platformDrugOf(lists, platform, drugId ?? ''),
    dose: dose === null ? null : Dose.parse(dose),
  }));
}

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** The row of a member's favourite. */
const kept = (memberId: string, { source, drugId }: FavouriteDrugParams) =>
  and(
    eq(doctorDrugFavourite.memberId, memberId),
    source === 'platform'
      ? eq(doctorDrugFavourite.drugId, drugId)
      : eq(doctorDrugFavourite.clinicDrugId, drugId),
  );

@Injectable()
export class DrugFavouritesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DRUG_LISTS) private readonly lists: DrugLists,
  ) {}

  list(scope: RequestScope): Promise<FavouriteDrugs> {
    return this.tenants.run(scope, async (tx) => {
      const me = await memberOfUser(tx, scope.userId);
      if (me === null) return { items: [] };
      const platform = await platformDrugs(tx, this.lists);
      return { items: await favouritesOf(tx, me, this.lists, platform) };
    });
  }

  /** Stars a drug once, or replaces the dose kept with it; the member's writes run one by one. */
  put(scope: RequestScope, key: FavouriteDrugParams, dose: Dose | null): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      const me = await this.#member(tx, scope);
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('doctor_drug_favourite'), hashtext(${me}))`,
      );
      const at = this.clock.now();
      if (key.source === 'clinic' && !isUuid(key.drugId)) throw new NotFoundException();
      const [changed] = await tx
        .update(doctorDrugFavourite)
        .set({ dose, updatedAt: at })
        .where(kept(me, key))
        .returning({ id: doctorDrugFavourite.id });
      if (changed) return;
      if (!(await this.#offered(tx, key))) throw new NotFoundException();
      const [held] = await tx
        .select({ used: count() })
        .from(doctorDrugFavourite)
        .where(eq(doctorDrugFavourite.memberId, me));
      const used = held?.used ?? 0;
      if (used >= DRUG_RULES.favouritesMax) {
        throw new ApiError(409, 'limit_reached', undefined, undefined, {
          key: 'favourite_drugs',
          limit: DRUG_RULES.favouritesMax,
          used,
        });
      }
      await tx.insert(doctorDrugFavourite).values({
        tenantId: scope.tenantId,
        memberId: me,
        source: key.source,
        drugId: key.source === 'platform' ? key.drugId : null,
        clinicDrugId: key.source === 'clinic' ? key.drugId : null,
        dose,
        createdAt: at,
        updatedAt: at,
      });
    });
  }

  remove(scope: RequestScope, key: FavouriteDrugParams): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      const me = await this.#member(tx, scope);
      if (key.source === 'clinic' && !isUuid(key.drugId)) return;
      await tx.delete(doctorDrugFavourite).where(kept(me, key));
    });
  }

  async #member(tx: Tx, { userId }: RequestScope): Promise<string> {
    const me = await memberOfUser(tx, userId);
    if (me === null) throw new ApiError(403, 'forbidden');
    return me;
  }

  /** A drug the clinic may write now: one it was given, or its own that is not archived. */
  async #offered(tx: Tx, { source, drugId }: FavouriteDrugParams): Promise<boolean> {
    if (source === 'platform') return (await givenDrug(tx, this.lists, drugId)) !== null;
    const [own] = await tx
      .select({ archivedAt: clinicDrug.archivedAt })
      .from(clinicDrug)
      .where(eq(clinicDrug.id, drugId));
    return own?.archivedAt === null;
  }
}
