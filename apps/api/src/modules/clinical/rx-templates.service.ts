// «قوالبي» (spec A-08 criteria 7, 42, 45; slice A-08-03; the screen contract's rows): a doctor's own
// prescription lines under a name, in this clinic. Nobody else reads them, and they name no patient,
// so they are not audited, as favourites are not. Their drugs are looked up as they are today, so an
// archived or withdrawn one is marked. A doctor's writes run one at a time.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AddRxTemplateRequest,
  type ChangeRxTemplateRequest,
  type MyRxTemplate,
  type MyRxTemplates,
  PRESCRIPTION_RULES,
  RxTemplateLineInput,
} from '@shifa/contracts';
import { prescriptionTemplate, type Tx } from '@shifa/db';
import { and, asc, count, desc, eq, ne, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { squashed } from './diagnosis-list.ts';
import { DRUG_LISTS, type DrugLists } from './drug-list.ts';
import { assertLines, contentOf, drugBook, type LineSaid } from './rx-lines.ts';
import { heldCommand, keepCommand } from './visit-store.ts';

type TemplateRow = typeof prescriptionTemplate.$inferSelect;
const { memberId, matchKey, id: templateId } = prescriptionTemplate;

const said = (row: TemplateRow): LineSaid[] => row.lines.map((l) => RxTemplateLineInput.parse(l));

@Injectable()
export class RxTemplatesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DRUG_LISTS) private readonly drugs: DrugLists,
  ) {}

  list(scope: RequestScope): Promise<MyRxTemplates> {
    return this.tenants.run(scope, async (tx) => {
      const me = await memberOfUser(tx, scope.userId);
      const { useCount, lastUsedAt, name } = prescriptionTemplate;
      const rows =
        me === null
          ? []
          : await tx
              .select()
              .from(prescriptionTemplate)
              .where(eq(memberId, me))
              .orderBy(
                desc(useCount),
                sql`${lastUsedAt} desc nulls last`,
                asc(name),
                asc(templateId),
              );
      return { items: await this.#views(tx, rows), limit: PRESCRIPTION_RULES.templatesMax };
    });
  }

  add(
    scope: RequestScope,
    { commandId, name, lines }: AddRxTemplateRequest,
  ): Promise<MyRxTemplate> {
    const { tenantId, userId } = scope;
    const hash = this.hashes.of([name, lines]);
    return this.tenants.run(scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const me = await this.#member(tx, scope);
      if (command) {
        const same =
          command.kind === 'rx_template_add' &&
          command.userId === userId &&
          command.result.body === hash;
        const kept = same ? await this.#found(tx, me, command.targetId) : undefined;
        if (!kept) throw new ApiError(409, 'command_id_taken');
        return this.#view(tx, kept);
      }
      assertLines(await drugBook(tx, this.drugs, lines), lines);
      await this.#assertName(tx, me, name);
      const [held] = await tx
        .select({ used: count() })
        .from(prescriptionTemplate)
        .where(eq(memberId, me));
      const used = held?.used ?? 0;
      const limit = PRESCRIPTION_RULES.templatesMax;
      if (used >= limit) {
        const reached = { key: 'rx_templates', limit, used };
        throw new ApiError(409, 'limit_reached', undefined, undefined, reached);
      }
      const at = this.clock.now();
      const [row] = await tx
        .insert(prescriptionTemplate)
        .values({
          tenantId,
          memberId: me,
          name,
          matchKey: squashed(name),
          lines: [...lines],
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('prescription template not written');
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'rx_template_add',
        targetId: row.id,
        result: { body: hash },
        userId,
      });
      return this.#view(tx, row);
    });
  }

  change(
    scope: RequestScope,
    id: string,
    { expectVersion, name, lines }: ChangeRxTemplateRequest,
  ): Promise<MyRxTemplate> {
    return this.tenants.run(scope, async (tx) => {
      const { me, current } = await this.#held(tx, scope, id, expectVersion);
      assertLines(await drugBook(tx, this.drugs, lines), lines);
      await this.#assertName(tx, me, name, id);
      const [row] = await tx
        .update(prescriptionTemplate)
        .set({
          name,
          matchKey: squashed(name),
          lines: [...lines],
          version: current.version + 1,
          updatedAt: this.clock.now(),
        })
        .where(eq(templateId, id))
        .returning();
      if (!row) throw new Error('prescription template not changed');
      return this.#view(tx, row);
    });
  }

  remove(scope: RequestScope, id: string, expectVersion: number): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      await this.#held(tx, scope, id, expectVersion);
      await tx.delete(prescriptionTemplate).where(eq(templateId, id));
    });
  }

  /** The doctor's own template at `expectVersion`: 404 for another's, 409 `stale`. */
  async #held(tx: Tx, scope: RequestScope, id: string, expectVersion: number) {
    const me = await this.#member(tx, scope);
    const current = await this.#found(tx, me, id);
    if (!current) throw new NotFoundException();
    if (current.version !== expectVersion) {
      const names = await namesByUser(tx, [scope.userId]);
      throw ApiError.stale({
        updatedAt: current.updatedAt.toISOString(),
        updatedByName: names.get(scope.userId) ?? null,
      });
    }
    return { me, current };
  }

  /** The signed-in doctor's membership, their templates held until the transaction ends. */
  async #member(tx: Tx, { userId }: RequestScope): Promise<string> {
    const me = await memberOfUser(tx, userId);
    if (me === null) throw new ApiError(403, 'forbidden');
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('prescription_template'), hashtext(${me}))`,
    );
    return me;
  }

  async #found(tx: Tx, me: string, id: string): Promise<TemplateRow | undefined> {
    const [row] = await tx
      .select()
      .from(prescriptionTemplate)
      .where(and(eq(templateId, id), eq(memberId, me)));
    return row;
  }

  async #assertName(tx: Tx, me: string, name: string, id?: string): Promise<void> {
    // «ـــ» is no name.
    if (squashed(name) === '') {
      throw new RequestValidationError([{ path: 'body.name', code: 'custom' }]);
    }
    const [held] = await tx
      .select({ name: prescriptionTemplate.name })
      .from(prescriptionTemplate)
      .where(
        and(
          eq(memberId, me),
          eq(matchKey, squashed(name)),
          id === undefined ? undefined : ne(templateId, id),
        ),
      );
    if (held) throw ApiError.nameTaken(held.name);
  }

  async #view(tx: Tx, row: TemplateRow): Promise<MyRxTemplate> {
    const [view] = await this.#views(tx, [row]);
    if (!view) throw new Error('no view of a prescription template');
    return view;
  }

  async #views(tx: Tx, rows: readonly TemplateRow[]): Promise<MyRxTemplate[]> {
    const lines = new Map(rows.map((r) => [r.id, said(r)]));
    const book = await drugBook(tx, this.drugs, [...lines.values()].flat());
    return rows.map(({ id, name, useCount, lastUsedAt, version }) => ({
      id,
      name,
      lines: (lines.get(id) ?? []).map((l) => contentOf(book, l)),
      useCount,
      lastUsedAt: lastUsedAt?.toISOString() ?? null,
      version,
    }));
  }
}
