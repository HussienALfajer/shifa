// «الأسعار والخدمات» (spec A-06 criteria 10, 51, 33; SCH-05; slice A-06-04a; contract rows The
// list, Open a service, New service, Edit, The appointment-type link, «أضف خدمة»):
// * `search` and `read`: `billing.setup.manage` (a support session reads);
// * `forBranch`: the active services with the branch's price applied (`billing.charge` there;
//   404 a branch the clinic does not have, 403 `branch_not_held` one the member holds no role in);
// * `create` and `update`: the clinic's saves run one at a time (the setup row is locked), so the
//   name and code checks are never raced (the unique indexes stay the last word). An active name
//   (folded) is unique, a code is unique whatever its case or state (409 `name_taken`,
//   `code_taken` with the service holding it). A branch price is in the service's currency (400
//   `branch_price_currency`); a currency change needs a new price (400 `price_required`) and
//   clears the branch prices unless new ones come with it. A deactivated service is never deleted
//   and no type starts with it any longer. A change names its version (409 `stale`); a save that
//   changes nothing keeps it. Every price change is a history row; audit rows carry codes only.
// B-02-02: `search` keeps to dental treatments, a change carries their dental details, and one that
// waits for its price stays so until it is given one. Picking and pricing many: dental-services.
// A new price reaches new invoices only: invoices copy their prices (A-06-04b).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type BranchServiceList,
  type CreateServiceRequest,
  INVOICE_RULES,
  SERVICE_RULES,
  type ServiceChangeKind,
  type ServiceDetail,
  type ServicePage,
  type ServiceSaved,
  type ServiceSearchRequest,
  type UpdateServiceRequest,
} from '@shifa/contracts';
import { service, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  activeTypeLinks,
  linkServiceTypes,
  type TypeMoved,
  typesOfServices,
} from '../scheduling/index.ts';
import { dentalSet } from './dental-details.ts';
import { reachIn } from './invoice-access.ts';
import type { Who } from './rates.service.ts';
import { draftsWith, FREQUENT_DAYS_MS, frequentIds } from './service-use.ts';
import {
  activeByName,
  branchPricesOf,
  branchServices,
  byCode,
  findService,
  historyOf,
  matches,
  type ServiceRow,
  serviceRows,
  serviceView,
  serviceViews,
} from './services-store.ts';
import {
  auditService,
  branchEvents,
  checkedBranchPrices,
  clearBranchPrices,
  invalid,
  type PriceEvent,
  serviceNameKey,
  writeBranchPrices,
  writeEvents,
} from './services-writes.ts';
import { activeBranches, lockSetup, nameOfUser } from './settings-store.ts';

/** 409 `name_taken` or `code_taken` naming the service that holds it. */
function taken(code: 'name_taken' | 'code_taken', holder: ServiceRow): ApiError {
  const error = code === 'name_taken' ? ApiError.nameTaken(holder.name) : new ApiError(409, code);
  error.figures = { serviceId: holder.id, serviceCode: holder.code };
  return error;
}

/** An inactive service never starts a type: 400 when one comes with types (OD-211). */
function noTypesWhenInactive(typeIds: readonly string[] | undefined): void {
  if (typeIds !== undefined && typeIds.length > 0) {
    throw invalid('body.appointmentTypeIds', 'inactive_with_types');
  }
}

type Change = ServiceChangeKind | 'name' | 'code' | 'types' | 'dental';

@Injectable()
export class BillingServicesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  search(scope: RequestScope, body: ServiceSearchRequest): Promise<ServicePage> {
    return this.tenants.run(scope, async (tx) => {
      const active = body.active ?? 'true';
      const rows = (await serviceRows(tx)).filter(
        (r) =>
          (active === 'all' || String(r.active) === active) &&
          (body.dental !== true || r.dental !== null) &&
          matches(r, body.text),
      );
      const offset = Number.parseInt(body.cursor ?? '0', 10);
      const slice = rows.slice(offset, offset + (body.limit ?? SERVICE_RULES.pageDefault));
      const end = offset + slice.length;
      return {
        items: await serviceViews(tx, slice),
        total: rows.length,
        nextCursor: end < rows.length ? String(end) : null,
      };
    });
  }

  forBranch(who: Who, branchId: string): Promise<BranchServiceList> {
    return this.tenants.run(who.scope, async (tx) => {
      if (!(await activeBranches(tx)).some((b) => b.id === branchId)) {
        throw new NotFoundException();
      }
      // A sensitive key (a doctor's switch): held in the branch by role or by the member's switch.
      if (!who.permissions.holdsIn(who.principal, 'billing.charge', branchId)) {
        throw new ApiError(403, 'branch_not_held');
      }
      return { items: await branchServices(tx, branchId) };
    });
  }

  /** The doctor's most charged active services in the branch, last 30 days (OD-194). */
  frequent(who: Who, doctorMemberId: string, branchId: string): Promise<BranchServiceList> {
    return this.tenants.run(who.scope, async (tx) => {
      if (!(await activeBranches(tx)).some((b) => b.id === branchId)) {
        throw new NotFoundException();
      }
      if (!who.permissions.holdsIn(who.principal, 'billing.charge', branchId)) {
        throw new ApiError(403, 'branch_not_held');
      }
      // A doctor reads their own most used services, not a colleague's (security review N4).
      const reach = await reachIn(tx, who, branchId);
      if (!reach || (reach.limited && reach.me !== doctorMemberId)) return { items: [] };
      const since = new Date(this.clock.now().getTime() - FREQUENT_DAYS_MS);
      const ids = await frequentIds(tx, doctorMemberId, branchId, since);
      const active = new Map((await branchServices(tx, branchId)).map((s) => [s.id, s]));
      const items = ids.flatMap((id) => {
        const s = active.get(id);
        return s ? [s] : [];
      });
      return { items: items.slice(0, INVOICE_RULES.frequentMax) };
    });
  }

  read(scope: RequestScope, id: string): Promise<ServiceDetail> {
    return this.tenants.run(scope, async (tx) => {
      const row = await findService(tx, id);
      if (!row) throw new NotFoundException();
      return {
        ...(await serviceView(tx, row)),
        history: await historyOf(tx, id),
        draftsAffected: await draftsWith(tx, id),
      };
    });
  }

  create(
    scope: RequestScope,
    body: CreateServiceRequest,
    requestId: string,
  ): Promise<ServiceSaved> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const active = body.active ?? true;
      if (!active) noTypesWhenInactive(body.appointmentTypeIds);
      const nameKey = serviceNameKey(body.name);
      const prices = await checkedBranchPrices(tx, body.branchPrices ?? [], body.currency);
      const typeIds = active ? await this.#types(tx, body.appointmentTypeIds ?? []) : [];
      if (active) await this.#nameFree(tx, nameKey, null);
      if (body.code !== undefined) await this.#codeFree(tx, body.code, null);
      const at = this.clock.now();
      const [row] = await tx
        .insert(service)
        .values({
          tenantId: scope.tenantId,
          name: body.name,
          nameKey,
          code: body.code ?? null,
          currency: body.currency,
          priceMinor: BigInt(body.price),
          active,
          createdBy: scope.userId,
          updatedBy: scope.userId,
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('service not written');
      await writeBranchPrices(tx, row, new Map(), prices);
      await writeEvents(tx, scope, row.id, at, [
        { kind: 'created', to: { currency: row.currency, minor: BigInt(body.price) } },
        ...branchEvents(new Map(), prices, row.currency, row.currency),
      ]);
      const moved = typeIds.length > 0 ? await linkServiceTypes(tx, row.id, typeIds) : [];
      await auditService(tx, scope, {
        requestId,
        targetId: row.id,
        event: 'billing.service_created',
        data: { currency: row.currency, branchPrices: prices.size, types: typeIds.length, active },
      });
      return { ...(await serviceView(tx, row)), moved };
    });
  }

  update(
    scope: RequestScope,
    id: string,
    body: UpdateServiceRequest,
    requestId: string,
  ): Promise<ServiceSaved> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const row = await findService(tx, id);
      if (!row) throw new NotFoundException();
      if (row.version !== body.expectVersion) {
        throw ApiError.stale({
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: await nameOfUser(tx, row.updatedBy),
        });
      }
      const currency = body.currency ?? row.currency;
      const currencyChanged = currency !== row.currency;
      if (currencyChanged && body.price === undefined) {
        throw invalid('body.price', 'price_required');
      }
      const price = body.price === undefined ? row.priceMinor : BigInt(body.price);
      const active = body.active ?? row.active;
      if (!active) noTypesWhenInactive(body.appointmentTypeIds);
      const dental = await dentalSet(tx, scope, row, body.dental, this.clock.now());
      // One that waits for its price is in no list that charges, so it starts no type and has no
      // branch price before it (B-02-02).
      const starts = (body.appointmentTypeIds ?? []).length + (body.branchPrices ?? []).length > 0;
      if (price === null && starts) throw invalid('body.price', 'price_required');
      const name = body.name ?? row.name;
      const nameKey = body.name === undefined ? row.nameKey : serviceNameKey(name);
      const code = body.code === undefined ? row.code : body.code;
      const before = new Map(
        (await branchPricesOf(tx, [id])).map((p) => [p.branchId, p.priceMinor] as const),
      );
      let after = before;
      if (body.branchPrices !== undefined) {
        after = await checkedBranchPrices(tx, body.branchPrices, currency);
        // The form lists active branches only: an archived branch keeps its price as it was.
        const open = new Set((await activeBranches(tx)).map((b) => b.id));
        for (const [b, p] of before) if (!open.has(b) && !currencyChanged) after.set(b, p);
      } else if (currencyChanged) {
        after = new Map();
      }
      const typeIds =
        body.appointmentTypeIds !== undefined && active
          ? await this.#types(tx, body.appointmentTypeIds)
          : null;
      if (active && (nameKey !== row.nameKey || !row.active)) {
        await this.#nameFree(tx, nameKey, id);
      }
      if (code !== null && code.toLowerCase() !== row.code?.toLowerCase()) {
        await this.#codeFree(tx, code, id);
      }

      const changes: Change[] = [];
      const events: PriceEvent[] = [];
      const was =
        row.priceMinor === null ? null : { currency: row.currency, minor: row.priceMinor };
      const next = price === null ? null : { currency, minor: price };
      if (name !== row.name) changes.push('name');
      if (code !== row.code) changes.push('code');
      if (dental !== row.dental) changes.push('dental');
      if (currencyChanged) {
        changes.push('currency');
        events.push({ kind: 'currency', from: was, to: next });
      } else if (price !== row.priceMinor) {
        changes.push('price');
        events.push({ kind: 'price', from: was, to: next });
      }
      // A currency change's own row records the clearing of the old branch prices (gap 50); only
      // new branch prices given with it get rows of their own.
      const moves = currencyChanged
        ? branchEvents(new Map(), after, currency, currency)
        : branchEvents(before, after, row.currency, currency);
      if (moves.length > 0) changes.push('branch_price');
      events.push(...moves);
      const linked = ((await typesOfServices(tx, [id])).get(id) ?? []).sort();
      const wanted = active ? [...(typeIds ?? linked)].sort() : [];
      if (wanted.length !== linked.length || wanted.some((t, i) => t !== linked[i])) {
        changes.push('types');
      }
      if (active !== row.active) {
        const kind = active ? 'reactivated' : 'deactivated';
        changes.push(kind);
        events.push({ kind });
      }
      if (changes.length === 0) return { ...(await serviceView(tx, row)), moved: [] };

      // A currency change first removes the branch prices: their key holds the currency.
      if (currencyChanged) await clearBranchPrices(tx, id);
      else await writeBranchPrices(tx, row, before, after);
      const at = this.clock.now();
      const [saved] = await tx
        .update(service)
        .set({
          name,
          nameKey,
          code,
          currency,
          priceMinor: price,
          dental,
          active,
          version: row.version + 1,
          updatedBy: scope.userId,
          updatedAt: at < row.createdAt ? row.createdAt : at,
        })
        .where(eq(service.id, id))
        .returning();
      if (!saved) throw new Error('service not saved');
      if (currencyChanged) await writeBranchPrices(tx, saved, new Map(), after);
      await writeEvents(tx, scope, id, at, events);
      let moved: TypeMoved[] = [];
      // A deactivation clears every link, archived types' too (a restored type must not start
      // with an inactive service).
      if (changes.includes('types') || !active) moved = await linkServiceTypes(tx, id, wanted);
      await auditService(tx, scope, {
        requestId,
        targetId: id,
        event: 'billing.service_changed',
        data: { currency, changes },
      });
      return { ...(await serviceView(tx, saved)), moved };
    });
  }

  /** The types, checked: active types of the clinic (400 `appointment_type`). */
  async #types(tx: Tx, typeIds: readonly string[]): Promise<string[]> {
    const unique = [...new Set(typeIds)];
    const found = await activeTypeLinks(tx, unique);
    const missing = typeIds.findIndex((t) => !found.has(t));
    if (missing >= 0) {
      throw invalid(`body.appointmentTypeIds.${String(missing)}`, 'appointment_type');
    }
    return unique;
  }

  async #nameFree(tx: Tx, nameKey: string, self: string | null): Promise<void> {
    const holder = await activeByName(tx, nameKey, self);
    if (holder) throw taken('name_taken', holder);
  }

  async #codeFree(tx: Tx, code: string, self: string | null): Promise<void> {
    const holder = await byCode(tx, code, self);
    if (holder) throw taken('code_taken', holder);
  }
}
