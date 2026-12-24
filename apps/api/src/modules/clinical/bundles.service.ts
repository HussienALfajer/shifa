// «باقات الخطة» as a doctor keeps them (spec A-08 criteria 17, 45; slice A-08-05; the screen contract's
// rows): from scratch or from a visit of their own, shared with the clinic's doctors if they wish,
// changed and deleted by them alone, copied by anyone who may use them. They name no patient, so
// they are not audited, as templates are not; making one from a visit reads that visit, and is.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AddBundleRequest,
  BUNDLE_RULES,
  type ChangeBundleRequest,
  type PlanBundle,
  type PlanBundles,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { isEmpty, keptOf, partsOfVisit, partsView } from './bundle-parts.ts';
import {
  bundlesOf,
  changeBundle,
  deleteBundle,
  insertBundle,
  type KeptParts,
  lockOwner,
  type OwnedBundle,
  partsOf,
  sharedBundles,
  usableBundle,
} from './bundles-store.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists, squashed } from './diagnosis-list.ts';
import { DRUG_LISTS, type DrugLists } from './drug-list.ts';
import { drugBook } from './rx-lines.ts';
import { assertOwn, type ClinicalWho, readableVisit } from './visit-access.ts';
import { heldCommand, keepCommand } from './visit-store.ts';
import { visitViewRow, writeView } from './visit-view.ts';

/** `name`, or with the first number none of `held` has, within the longest name. */
export function freeName(name: string, held: readonly string[]): string {
  const taken = new Set(held.map(squashed));
  for (let n = 1; ; n += 1) {
    const end = n === 1 ? '' : ` (${String(n)})`;
    const tried = `${name.slice(0, BUNDLE_RULES.nameMax - end.length).trimEnd()}${end}`;
    if (!taken.has(squashed(tried))) return tried;
  }
}

@Injectable()
export class BundlesService {
  readonly #lists: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
    @Inject(DRUG_LISTS) private readonly drugs: DrugLists,
  ) {
    this.#lists = new MemberLimit({ max: BUNDLE_RULES.listsPerMinute, windowMs: 60_000 }, clock);
  }

  async list(scope: RequestScope, from: 'mine' | 'shared'): Promise<PlanBundles> {
    if (!this.#lists.take(scope)) throw new ApiError(429, 'rate_limited');
    return this.tenants.run(scope, async (tx) => {
      const me = await memberOfUser(tx, scope.userId);
      const rows =
        me === null ? [] : await (from === 'mine' ? bundlesOf(tx, me) : sharedBundles(tx, me));
      return { items: await this.#views(tx, me, rows), limit: BUNDLE_RULES.bundlesMax };
    });
  }

  add(who: ClinicalWho, body: AddBundleRequest, requestId: string): Promise<PlanBundle> {
    const { commandId, name, shared, parts, fromVisitId } = body;
    const hash = this.hashes.of([name, shared, parts ?? null, fromVisitId ?? null]);
    return this.tenants.run(who.scope, (tx) =>
      this.#keep(tx, who.scope, { kind: 'bundle_add', commandId, hash }, async (me) => {
        const kept = parts
          ? await keptOf(tx, { lists: this.lists, drugs: this.drugs }, parts)
          : await this.#fromVisit(tx, who, fromVisitId ?? '', requestId);
        this.#assertRoom(await bundlesOf(tx, me));
        await this.#assertName(tx, me, name);
        return { name, shared, parts: kept };
      }),
    );
  }

  copy(scope: RequestScope, id: string, commandId: string): Promise<PlanBundle> {
    const hash = this.hashes.of([id]);
    return this.tenants.run(scope, (tx) =>
      this.#keep(tx, scope, { kind: 'bundle_copy', commandId, hash }, async (me) => {
        const source = await usableBundle(tx, me, id);
        if (!source) throw new NotFoundException();
        const own = await bundlesOf(tx, me);
        this.#assertRoom(own);
        const name = freeName(
          source.row.name,
          own.map((b) => b.row.name),
        );
        return { name, shared: false, parts: partsOf(source.row) };
      }),
    );
  }

  change(
    scope: RequestScope,
    id: string,
    { expectVersion, name, shared, parts }: ChangeBundleRequest,
  ): Promise<PlanBundle> {
    return this.tenants.run(scope, async (tx) => {
      const { me } = await this.#held(tx, scope, id, expectVersion);
      const kept = await keptOf(tx, { lists: this.lists, drugs: this.drugs }, parts);
      await this.#assertName(tx, me, name, id);
      const written = { name, matchKey: squashed(name), shared, parts: kept };
      await changeBundle(tx, id, this.clock.now(), written);
      return this.#view(tx, me, id);
    });
  }

  remove(scope: RequestScope, id: string, expectVersion: number): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      await this.#held(tx, scope, id, expectVersion);
      await deleteBundle(tx, id);
    });
  }

  /** What `make` answers, kept as the member's own bundle; a repeated command answers it again. */
  async #keep(
    tx: Tx,
    { tenantId, userId }: RequestScope,
    {
      kind,
      commandId,
      hash,
    }: { kind: 'bundle_add' | 'bundle_copy'; commandId: string; hash: string },
    make: (me: string) => Promise<{ name: string; shared: boolean; parts: KeptParts }>,
  ): Promise<PlanBundle> {
    const command = await heldCommand(tx, tenantId, commandId);
    const me = await this.#member(tx, userId);
    if (command) {
      const same =
        command.kind === kind && command.userId === userId && command.result.body === hash;
      const kept = same ? await usableBundle(tx, me, command.targetId) : undefined;
      if (!kept) throw new ApiError(409, 'command_id_taken');
      return this.#view(tx, me, kept.row.id);
    }
    const made = await make(me);
    const id = await insertBundle(
      tx,
      { tenantId, me, at: this.clock.now() },
      { ...made, matchKey: squashed(made.name) },
    );
    const result = { body: hash };
    await keepCommand(tx, { tenantId, id: commandId, kind, targetId: id, result, userId });
    return this.#view(tx, me, id);
  }

  /** The parts of one's own visit, which is a read of it; 400 when it holds none of them. */
  async #fromVisit(tx: Tx, who: ClinicalWho, id: string, requestId: string): Promise<KeptParts> {
    const visit = await readableVisit(tx, who, id);
    assertOwn(who, visit);
    const parts = await partsOfVisit(tx, visit.row);
    if (isEmpty(parts)) {
      throw new RequestValidationError([
        { path: 'body.fromVisitId', code: 'custom', reason: 'empty_bundle' },
      ]);
    }
    await writeView(tx, who, visitViewRow(who, visit.row, requestId));
    return parts;
  }

  /** The member's own bundle at `expectVersion`: 404, 403 another's shared one, 409 `stale`. */
  async #held(
    tx: Tx,
    { userId }: RequestScope,
    id: string,
    expectVersion: number,
  ): Promise<{ me: string }> {
    const me = await this.#member(tx, userId);
    const found = await usableBundle(tx, me, id);
    if (!found) throw new NotFoundException();
    const { row, owner } = found;
    if (row.memberId !== me) throw new ApiError(403, 'forbidden');
    if (row.version !== expectVersion) {
      throw ApiError.stale({ updatedAt: row.updatedAt.toISOString(), updatedByName: owner.name });
    }
    return { me };
  }

  /** The signed-in doctor's membership, their bundles held until the transaction ends. */
  async #member(tx: Tx, userId: string): Promise<string> {
    const me = await memberOfUser(tx, userId);
    if (me === null) throw new ApiError(403, 'forbidden');
    await lockOwner(tx, me);
    return me;
  }

  #assertRoom({ length: used }: readonly OwnedBundle[]): void {
    const limit = BUNDLE_RULES.bundlesMax;
    if (used < limit) return;
    const reached = { key: 'plan_bundles', limit, used };
    throw new ApiError(409, 'limit_reached', undefined, undefined, reached);
  }

  async #assertName(tx: Tx, me: string, name: string, id?: string): Promise<void> {
    const key = squashed(name);
    // «ـــ» is no name.
    if (key === '') throw new RequestValidationError([{ path: 'body.name', code: 'custom' }]);
    const held = (await bundlesOf(tx, me)).find((b) => b.row.matchKey === key && b.row.id !== id);
    if (held) throw ApiError.nameTaken(held.row.name);
  }

  async #view(tx: Tx, me: string, id: string): Promise<PlanBundle> {
    const found = await usableBundle(tx, me, id);
    const [view] = await this.#views(tx, me, found ? [found] : []);
    if (!view) throw new Error('no view of a plan bundle');
    return view;
  }

  async #views(tx: Tx, me: string | null, bundles: readonly OwnedBundle[]): Promise<PlanBundle[]> {
    const kept = bundles.map((b) => ({ ...b, parts: partsOf(b.row) }));
    const book = await drugBook(
      tx,
      this.drugs,
      kept.flatMap((b) => b.parts.lines),
    );
    return kept.map(({ row, owner, parts }) => {
      const own = row.memberId === me;
      return {
        id: row.id,
        name: row.name,
        owner: { ...owner },
        own,
        shared: row.shared,
        parts: partsView(this.lists, book, parts),
        useCount: row.useCount,
        lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
        version: row.version,
        allowed: own ? ['edit_bundle', 'share_bundle'] : [],
      };
    });
  }
}
