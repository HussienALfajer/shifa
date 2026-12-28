// A member's favourites bar on the dental chart (spec B-01a criteria 18, 22; slice B-01-02), one for
// adults and one for milk teeth, in this clinic. Their own; nobody else reads it. Until they choose,
// the usual ones of @shifa/dental-chart.
import { Inject, Injectable } from '@nestjs/common';
import type { DentalFavourites } from '@shifa/contracts';
import { dentalFavourite } from '@shifa/db';
import { CHILD_FAVOURITES, FAVOURITES, ITEMS, type Item, isFavourite } from '@shifa/dental-chart';
import { eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { memberOfUser } from '../scheduling/index.ts';

const kept = (keys: readonly string[], child: boolean): Item[] =>
  keys.flatMap((key) => ITEMS.filter((item) => item === key && isFavourite(item, child)));

@Injectable()
export class DentalFavouritesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  read(scope: RequestScope): Promise<DentalFavourites> {
    return this.tenants.run(scope, async (tx) => {
      const me = await memberOfUser(tx, scope.userId);
      const [row] =
        me === null
          ? []
          : await tx.select().from(dentalFavourite).where(eq(dentalFavourite.memberId, me));
      return row
        ? { adult: kept(row.adult, false), child: kept(row.child, true) }
        : { adult: [...FAVOURITES], child: [...CHILD_FAVOURITES] };
    });
  }

  replace(scope: RequestScope, { adult, child }: DentalFavourites): Promise<DentalFavourites> {
    return this.tenants.run(scope, async (tx) => {
      const memberId = await memberOfUser(tx, scope.userId);
      if (memberId === null) throw new ApiError(403, 'forbidden');
      const set = { adult, child, updatedAt: this.clock.now() };
      await tx
        .insert(dentalFavourite)
        .values({ tenantId: scope.tenantId, memberId, ...set })
        .onConflictDoUpdate({ target: [dentalFavourite.tenantId, dentalFavourite.memberId], set });
      return { adult, child };
    });
  }
}
