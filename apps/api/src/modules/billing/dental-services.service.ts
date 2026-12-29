// The price list's dental treatments (spec B-02a criteria 1, 2; slice B-02-02; contract rows «Picking
// from Shifa's list», «Many prices at once»): `billing.setup.manage`.
// * `ready`: Shifa's list (code, without prices) and which of it the clinic took, switched off too;
// * `pick`: one or many of them become services, with a price or without one yet, all or none; 409
//   `name_taken` names the pick refused: the treatment is there already, or an active service has
//   its name;
// * `price`: many services at once, dental or not, each at the version the member saw, all or none
//   (409 `stale` with those saved since). Another currency clears the branches' prices, as on one.
// The clinic's saves run one at a time (the setup row is locked). A repeat of a command answers the
// services as they are now. History and audit rows as on one service: codes, never a name or price.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  PickTreatmentsRequest,
  ReadyTreatments,
  ServiceRows,
  SetPricesRequest,
} from '@shifa/contracts';
import { service, type Tx } from '@shifa/db';
import { READY, type ReadyTreatment, readyTreatment } from '@shifa/dental-plans';
import { eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { keepCommand, replayOf } from './invoices-writes.ts';
import { activeByName, type ServiceRow, serviceRows, serviceViews } from './services-store.ts';
import { auditService, clearBranchPrices, serviceNameKey, writeEvents } from './services-writes.ts';
import { lockSetup } from './settings-store.ts';

const readyKeyOf = (row: ServiceRow): string | null => {
  const key = row.dental?.['readyKey'];
  return typeof key === 'string' ? key : null;
};
/** What a service keeps of a ready treatment: its own copy. */
const detailsOf = ({ key, fits, teeth, ...t }: ReadyTreatment) => ({
  readyKey: key,
  fits: fits.map(({ item, details }) => ({ item, details: [...details] })),
  teeth: [...teeth],
  per: t.per,
  minutes: t.minutes,
  lab: t.lab,
  consentKind: t.consentKind,
  nameEn: t.nameEn,
  plain: t.plain,
});

@Injectable()
export class BillingDentalServicesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  ready(scope: RequestScope): Promise<ReadyTreatments> {
    return this.tenants.run(scope, async (tx) => {
      const taken = new Set((await serviceRows(tx)).map(readyKeyOf));
      return {
        items: READY.map((t) => ({
          key: t.key,
          group: t.group,
          name: t.name,
          dental: detailsOf(t),
          taken: taken.has(t.key),
        })),
      };
    });
  }

  pick(scope: RequestScope, body: PickTreatmentsRequest, requestId: string): Promise<ServiceRows> {
    const picks = body.picks.map((pick, i) => {
      const treatment = readyTreatment(pick.readyKey);
      if (treatment) return { ...pick, treatment };
      const path = `body.picks.${String(i)}.readyKey`;
      throw new RequestValidationError([{ path, code: 'invalid_value' }]);
    });
    return this.tenants.run(scope, async (tx) => {
      const { commandId } = body;
      await lockSetup(tx, scope.tenantId);
      const order = picks.map((p) => p.readyKey);
      const held = await replayOf(tx, scope, commandId, 'treatments_pick');
      if (held !== null) return this.#picked(tx, order);
      const byKey = new Map((await serviceRows(tx)).map((r) => [readyKeyOf(r), r]));
      const at = this.clock.now();
      for (const { readyKey, price, currency, treatment } of picks) {
        const nameKey = serviceNameKey(treatment.name);
        const holder = byKey.get(readyKey) ?? (await activeByName(tx, nameKey, null));
        if (holder) throw taken(holder, readyKey);
        const priceMinor = price === null ? null : BigInt(price);
        const [row] = await tx
          .insert(service)
          .values({
            ...{ tenantId: scope.tenantId, name: treatment.name, nameKey, currency, priceMinor },
            dental: detailsOf(treatment),
            ...{ createdBy: scope.userId, updatedBy: scope.userId, createdAt: at, updatedAt: at },
          })
          .returning({ id: service.id });
        if (!row) throw new Error('treatment not written');
        const to = priceMinor === null ? null : { currency, minor: priceMinor };
        await writeEvents(tx, scope, row.id, at, [{ kind: 'created', to }]);
        await auditService(tx, scope, {
          requestId,
          targetId: row.id,
          event: 'billing.service_created',
          data: { currency, readyKey, priced: priceMinor !== null },
        });
      }
      await this.#keep(tx, scope, commandId, 'treatments_pick');
      return this.#picked(tx, order);
    });
  }

  price(scope: RequestScope, body: SetPricesRequest, requestId: string): Promise<ServiceRows> {
    return this.tenants.run(scope, async (tx) => {
      const { commandId } = body;
      await lockSetup(tx, scope.tenantId);
      const ids = body.rows.map((r) => r.id);
      if ((await replayOf(tx, scope, commandId, 'prices_set')) !== null) return this.#of(tx, ids);
      const known = new Map((await serviceRows(tx)).map((r) => [r.id, r]));
      const rows = body.rows.map((ask) => {
        const row = known.get(ask.id);
        if (!row) throw new NotFoundException();
        return { ask, row };
      });
      const stale = rows.filter(({ ask, row }) => row.version !== ask.expectVersion);
      if (stale.length > 0) {
        const error = new ApiError(409, 'stale');
        error.figures = { serviceIds: stale.map(({ row }) => row.id) };
        throw error;
      }
      for (const { ask, row } of rows) await this.#priceOne(tx, scope, row, ask, requestId);
      await this.#keep(tx, scope, commandId, 'prices_set');
      return this.#of(tx, ids);
    });
  }

  async #priceOne(
    tx: Tx,
    scope: RequestScope,
    row: ServiceRow,
    { price, currency }: SetPricesRequest['rows'][number],
    requestId: string,
  ): Promise<void> {
    const minor = BigInt(price);
    const moved = currency !== row.currency;
    if (!moved && minor === row.priceMinor) return;
    // Their key holds the currency.
    if (moved) await clearBranchPrices(tx, row.id);
    const at = this.clock.now();
    await tx
      .update(service)
      .set({
        ...{ currency, priceMinor: minor, version: row.version + 1, updatedBy: scope.userId },
        updatedAt: at < row.createdAt ? row.createdAt : at,
      })
      .where(eq(service.id, row.id));
    const kind = moved ? 'currency' : 'price';
    const from = row.priceMinor === null ? null : { currency: row.currency, minor: row.priceMinor };
    await writeEvents(tx, scope, row.id, at, [{ kind, from, to: { currency, minor } }]);
    await auditService(tx, scope, {
      requestId,
      targetId: row.id,
      event: 'billing.service_changed',
      data: { currency, changes: [kind] },
    });
  }

  /** Under the clinic's own id: the command wrote many services. */
  #keep(
    tx: Tx,
    scope: RequestScope,
    commandId: string,
    kind: 'treatments_pick' | 'prices_set',
  ): Promise<void> {
    const deviceTime = this.clock.now().toISOString();
    return keepCommand(tx, scope, { commandId, deviceTime, kind, targetId: scope.tenantId });
  }

  async #picked(tx: Tx, readyKeys: readonly string[]): Promise<ServiceRows> {
    const byKey = new Map((await serviceRows(tx)).map((r) => [readyKeyOf(r), r]));
    const rows = readyKeys.flatMap((key) => byKey.get(key) ?? []);
    return { items: await serviceViews(tx, rows) };
  }

  async #of(tx: Tx, ids: readonly string[]): Promise<ServiceRows> {
    const byId = new Map((await serviceRows(tx)).map((r) => [r.id, r]));
    return {
      items: await serviceViews(
        tx,
        ids.flatMap((id) => byId.get(id) ?? []),
      ),
    };
  }
}

function taken(holder: ServiceRow, readyKey: string): ApiError {
  const error = ApiError.nameTaken(holder.name);
  error.figures = { serviceId: holder.id, serviceCode: holder.code, readyKey };
  return error;
}
