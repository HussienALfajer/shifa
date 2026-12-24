// «أدوية العيادة» (spec A-08 criteria 3, 35, 54; slice A-08-02; the screen contract's rows): one list
// for the owner (`clinical.setup.manage`) and the doctors (`clinical.notes.write`), usable from the
// first day. The owner edits, archives and restores any; a doctor those they added. None is
// deleted, and a document already issued keeps its own text. The clinic's writes run one at a time.
// Audit rows carry the drug's id, its version and which fields changed, never its name.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AddClinicDrugRequest,
  type ChangeClinicDrugRequest,
  type ClinicDrug,
  type ClinicDrugSearchRequest,
  type ClinicDrugs,
  DRUG_RULES,
} from '@shifa/contracts';
import { type AuditEventName, auditEvent, clinicDrug, type Tx } from '@shifa/db';
import { and, asc, count, desc, eq, isNotNull, isNull, ne, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { wordsOf } from '../clinical-lists/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { squashed } from './diagnosis-list.ts';
import {
  type ClinicDrugRow,
  clinicView,
  DRUG_LISTS,
  type DrugLists,
  searchDrugs,
} from './drug-list.ts';
import { clinicDrugUses } from './prescription-store.ts';
import type { ClinicalWho } from './visit-access.ts';
import { heldCommand, keepCommand } from './visit-store.ts';

const manages = ({ principal, permissions }: ClinicalWho) =>
  permissions.holds(principal, 'clinical.setup.manage');
const writes = ({ principal, permissions }: ClinicalWho) =>
  permissions.holds(principal, 'clinical.notes.write');

/** 403 to a member who neither writes prescriptions nor manages the clinic's clinical setup. */
export function assertUsesDrugs(who: ClinicalWho): void {
  if (!manages(who) && !writes(who)) throw new ApiError(403, 'forbidden');
}

const mayChange = (who: ClinicalWho, row: ClinicDrugRow) =>
  manages(who) || (writes(who) && row.addedBy === who.scope.userId);

/** What makes two drugs of a form the same one: «٥٠٠ ملغ» and «500mg» are one strength. */
const matchKeyOf = ({ name, strength }: Pick<ClinicDrugRow, 'name' | 'strength'>): string =>
  `${squashed(name)}|${wordsOf(strength?.replaceAll('%', ' pct') ?? null)
    .map((w) => w.whole)
    .join(' ')}`;

type Said = Pick<ClinicDrugRow, 'name' | 'strength' | 'form' | 'tradeName' | 'groupKey'>;

@Injectable()
export class ClinicDrugsService {
  readonly #groups: ReadonlySet<string>;
  readonly #limit: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DRUG_LISTS) lists: DrugLists,
  ) {
    this.#limit = new MemberLimit({ max: DRUG_RULES.searchesPerMinute, windowMs: 60_000 }, clock);
    this.#groups = new Set(lists.flatMap((l) => l.groups.map((g) => g.key)));
  }

  search(
    who: ClinicalWho,
    { query, state, cursor }: ClinicDrugSearchRequest,
  ): Promise<ClinicDrugs> {
    assertUsesDrugs(who);
    if (!this.#limit.take(who.scope)) throw new ApiError(429, 'rate_limited');
    return this.tenants.run(who.scope, async (tx) => {
      const { archivedAt, id } = clinicDrug;
      // Ids are in the order of adding; a clinic has at most `clinicDrugsMax` rows.
      const rows = await tx
        .select()
        .from(clinicDrug)
        .where(state === 'active' ? isNull(archivedAt) : isNotNull(archivedAt))
        .orderBy(desc(id));
      const hits =
        query === null
          ? null
          : new Set(searchDrugs(rows.map(clinicView), query).map((drug) => drug.id));
      const left = rows.filter(
        (row) => (hits?.has(row.id) ?? true) && (cursor === null || row.id < cursor),
      );
      const page = left.slice(0, DRUG_RULES.clinicPage);
      const [other] = await tx
        .select({ n: count() })
        .from(clinicDrug)
        .where(state === 'active' ? isNotNull(archivedAt) : isNull(archivedAt));
      const others = other?.n ?? 0;
      return {
        items: await this.#views(tx, who, page),
        counts: {
          active: state === 'active' ? rows.length : others,
          archived: state === 'archived' ? rows.length : others,
        },
        next: left.length > page.length ? (page.at(-1)?.id ?? null) : null,
      };
    });
  }

  add(who: ClinicalWho, body: AddClinicDrugRequest, requestId: string): Promise<ClinicDrug> {
    assertUsesDrugs(who);
    const { tenantId, userId } = who.scope;
    const { commandId, name, strength, form, tradeName, group } = body;
    const said: Said = { name, strength, form, tradeName, groupKey: group };
    const hash = this.hashes.of([name, strength, form, tradeName, group]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) {
        const same =
          command.kind === 'clinic_drug_add' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        return this.#view(tx, who, await this.#found(tx, command.targetId));
      }
      this.#assertGroup(group);
      await this.#lock(tx, tenantId);
      await this.#assertNew(tx, said, null);
      const [held] = await tx.select({ used: count() }).from(clinicDrug);
      const used = held?.used ?? 0;
      if (used >= DRUG_RULES.clinicDrugsMax) {
        throw new ApiError(409, 'limit_reached', undefined, undefined, {
          key: 'clinic_drugs',
          limit: DRUG_RULES.clinicDrugsMax,
          used,
        });
      }
      const at = this.clock.now();
      const [row] = await tx
        .insert(clinicDrug)
        .values({
          ...said,
          tenantId,
          matchKey: matchKeyOf(said),
          addedBy: userId,
          addedAt: at,
          updatedBy: userId,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('clinic drug not written');
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'clinic_drug_add',
        targetId: row.id,
        result: { body: hash },
        userId,
      });
      await this.#audit(tx, who, requestId, 'clinical.clinic_drug_added', row);
      return this.#view(tx, who, row);
    });
  }

  change(
    who: ClinicalWho,
    id: string,
    { expectVersion, state, group, ...fields }: ChangeClinicDrugRequest,
    requestId: string,
  ): Promise<ClinicDrug> {
    assertUsesDrugs(who);
    return this.tenants.run(who.scope, async (tx) => {
      await this.#lock(tx, who.scope.tenantId);
      const current = await this.#found(tx, id);
      if (!mayChange(who, current)) throw new ApiError(403, 'forbidden');
      if (current.version !== expectVersion) {
        const names = await namesByUser(tx, [current.updatedBy]);
        throw ApiError.stale({
          updatedAt: current.updatedAt.toISOString(),
          updatedByName: names.get(current.updatedBy) ?? null,
        });
      }
      if (state !== undefined) return this.#move(tx, who, current, state, requestId);
      const said: Said = {
        name: fields.name ?? current.name,
        strength: fields.strength === undefined ? current.strength : fields.strength,
        form: fields.form ?? current.form,
        tradeName: fields.tradeName === undefined ? current.tradeName : fields.tradeName,
        groupKey: group === undefined ? current.groupKey : group,
      };
      if (said.groupKey !== current.groupKey) this.#assertGroup(said.groupKey);
      const changed = (['name', 'strength', 'form', 'tradeName', 'groupKey'] as const).filter(
        (key) => said[key] !== current[key],
      );
      if (changed.length === 0) return this.#view(tx, who, current);
      if (current.archivedAt === null) await this.#assertNew(tx, said, current);
      const row = await this.#save(tx, who, current, { ...said, matchKey: matchKeyOf(said) });
      await this.#audit(tx, who, requestId, 'clinical.clinic_drug_changed', row, changed);
      return this.#view(tx, who, row);
    });
  }

  /** Archives or restores; into the state it is in already, nothing changes. */
  async #move(
    tx: Tx,
    who: ClinicalWho,
    current: ClinicDrugRow,
    state: 'active' | 'archived',
    requestId: string,
  ): Promise<ClinicDrug> {
    const archived = state === 'archived';
    if (archived === (current.archivedAt !== null)) return this.#view(tx, who, current);
    if (!archived) await this.#assertNew(tx, current, current);
    const row = await this.#save(tx, who, current, {
      archivedAt: archived ? this.clock.now() : null,
    });
    const event = archived ? 'clinical.clinic_drug_archived' : 'clinical.clinic_drug_restored';
    await this.#audit(tx, who, requestId, event, row);
    return this.#view(tx, who, row);
  }

  #assertGroup(group: string | null): void {
    if (group !== null && !this.#groups.has(group)) {
      throw new RequestValidationError([
        { path: 'body.group', code: 'custom', reason: 'unknown_group' },
      ]);
    }
  }

  /**
   * 409 `duplicate_drug` with the drug that has the same name, strength and form. A new one meets
   * an archived one too, which the screen offers to restore; `current` only the active ones.
   */
  async #assertNew(tx: Tx, said: Said, current: ClinicDrugRow | null): Promise<void> {
    const { id, matchKey, form, archivedAt } = clinicDrug;
    const [held] = await tx
      .select({ id, archivedAt })
      .from(clinicDrug)
      .where(
        and(
          eq(matchKey, matchKeyOf(said)),
          eq(form, said.form),
          current === null ? undefined : and(isNull(archivedAt), ne(id, current.id)),
        ),
      )
      .orderBy(asc(sql`${archivedAt} is not null`), desc(id))
      .limit(1);
    if (!held) return;
    const error = new ApiError(409, 'duplicate_drug');
    error.figures = {
      drug: { id: held.id, state: held.archivedAt === null ? 'active' : 'archived' },
    };
    throw error;
  }

  async #lock(tx: Tx, tenantId: string): Promise<void> {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('clinic_drug'), hashtext(${tenantId}))`,
    );
  }

  async #found(tx: Tx, id: string): Promise<ClinicDrugRow> {
    const [row] = await tx.select().from(clinicDrug).where(eq(clinicDrug.id, id));
    if (!row) throw new NotFoundException();
    return row;
  }

  async #save(
    tx: Tx,
    { scope }: ClinicalWho,
    current: ClinicDrugRow,
    set: Partial<Said & Pick<ClinicDrugRow, 'matchKey' | 'archivedAt'>>,
  ): Promise<ClinicDrugRow> {
    const [row] = await tx
      .update(clinicDrug)
      .set({
        ...set,
        version: current.version + 1,
        updatedBy: scope.userId,
        updatedAt: this.clock.now(),
      })
      .where(eq(clinicDrug.id, current.id))
      .returning();
    if (!row) throw new Error('clinic drug not changed');
    return row;
  }

  async #audit(
    tx: Tx,
    { scope }: ClinicalWho,
    requestId: string,
    event: AuditEventName,
    { id, version }: ClinicDrugRow,
    fields?: readonly string[],
  ): Promise<void> {
    await tx.insert(auditEvent).values({
      tenantId: scope.tenantId,
      actorId: scope.userId,
      targetId: id,
      event,
      requestId,
      data: { version, ...(fields ? { fields } : {}) },
    });
  }

  async #view(tx: Tx, who: ClinicalWho, row: ClinicDrugRow): Promise<ClinicDrug> {
    const [view] = await this.#views(tx, who, [row]);
    if (!view) throw new Error('no view of a clinic drug');
    return view;
  }

  async #views(tx: Tx, who: ClinicalWho, rows: readonly ClinicDrugRow[]): Promise<ClinicDrug[]> {
    const names = await namesByUser(
      tx,
      rows.map((r) => r.addedBy),
    );
    const uses = await clinicDrugUses(
      tx,
      rows.map((r) => r.id),
    );
    return rows.map((row) => ({
      drug: clinicView(row),
      addedByName: names.get(row.addedBy) ?? null,
      useCount: uses.get(row.id) ?? 0,
      version: row.version,
      allowed:
        who.scope.readOnly !== true && mayChange(who, row) ? ['edit_drug', 'archive_drug'] : [],
    }));
  }
}
