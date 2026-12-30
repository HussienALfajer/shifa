// What a doctor adds to their draft visit besides the note (spec A-07 criteria 6, 17, 34, 36; slice
// A-07-06; the screen contract's «الزيارة» rows): a section copied from the chart's last signed
// visit, and services, which the billing module writes as lines of the visit's draft invoice at the
// price list's price. The visit is locked before its invoice, as every write of a visit does.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AddVisitServiceRequest,
  PreviousSection,
  VisitService,
  VisitServiceChoices,
} from '@shifa/contracts';
import type { AuditEventName, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  addVisitService,
  removeVisitService,
  TREATMENT_LINES_PORT,
  type TreatmentLinesPort,
  visitServiceChoices,
} from '../billing/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { copiedMarks, copyableText, previousSigned } from './copied-sections.ts';
import { servicesOf } from './signing-store.ts';
import {
  assertOwn,
  type ClinicalWho,
  type ReadableVisit,
  readable,
  readableVisit,
} from './visit-access.ts';
import {
  auditVisit,
  type ClinicalActor,
  heldCommand,
  keepCommand,
  lockVisit,
  sectionsOf,
  touchVisit,
  type VisitRow,
} from './visit-store.ts';
import { visitViewRow, writeView } from './visit-view.ts';

@Injectable()
export class VisitExtrasService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(TREATMENT_LINES_PORT) private readonly treatments: TreatmentLinesPort,
  ) {}

  /** The section's text there and whose visit it is: a read of that visit, so it is audited. */
  previousSection(
    who: ClinicalWho,
    visitId: string,
    linkId: string,
    requestId: string,
  ): Promise<PreviousSection> {
    return this.tenants.run(who.scope, async (tx) => {
      const visit = this.#ownDraft(who, await readableVisit(tx, who, visitId));
      const previous = await previousSigned(tx, who, visit);
      const text = previous ? copyableText(await sectionsOf(tx, previous.id), linkId) : null;
      const copiedFrom = previous && (await copiedMarks(tx, who, [previous.id])).get(previous.id);
      if (!previous || text === null || !copiedFrom) throw new ApiError(404, 'no_previous');
      await writeView(tx, who, visitViewRow(who, previous, requestId));
      return { text, copiedFrom };
    });
  }

  choices(who: ClinicalWho, visitId: string): Promise<VisitServiceChoices> {
    return this.tenants.run(who.scope, async (tx) => {
      const visit = await readableVisit(tx, who, visitId);
      assertOwn(who, visit);
      return visitServiceChoices(tx, who, visit.row, this.clock);
    });
  }

  add(
    who: ClinicalWho,
    visitId: string,
    { commandId, serviceId, quantity }: AddVisitServiceRequest,
    requestId: string,
  ): Promise<VisitService> {
    const { tenantId, userId } = who.scope;
    const hash = this.hashes.of([visitId, serviceId, quantity]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const visit = await readable(tx, who, await lockVisit(tx, visitId));
      assertOwn(who, visit);
      if (command) {
        const same =
          command.kind === 'service_add' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        // Removed since, or the line reopened under a new invoice: nothing to answer.
        const line = await this.#line(tx, who, visit.row, command.targetId);
        if (!line) throw new NotFoundException();
        return line;
      }
      const { row } = this.#ownDraft(who, visit);
      const input = { serviceId, quantity };
      const added = await addVisitService(tx, who, row, input, this.clock, this.treatments);
      if (!added) throw new NotFoundException();
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'service_add',
        targetId: added.lineId,
        result: { body: hash },
        userId,
      });
      await this.#changed(tx, who, row, requestId, 'clinical.service_added', {
        invoiceId: added.invoiceId,
        invoiceLineId: added.lineId,
        serviceId,
        quantity,
      });
      const line = await this.#line(tx, who, row, added.lineId);
      if (!line) throw new Error('a service added and not found');
      return line;
    });
  }

  remove(
    who: ClinicalWho,
    visitId: string,
    invoiceLineId: string,
    requestId: string,
  ): Promise<void> {
    return this.tenants.run(who.scope, async (tx) => {
      const visit = await readable(tx, who, await lockVisit(tx, visitId));
      const { row } = this.#ownDraft(who, visit);
      const removed = await removeVisitService(tx, who, row, invoiceLineId, this.clock);
      if (!removed) throw new NotFoundException();
      await this.#changed(tx, who, row, requestId, 'clinical.service_removed', {
        ...removed,
        invoiceLineId,
      });
    });
  }

  /** The visit when it is the member's own (403) and a draft (409). */
  #ownDraft(who: ClinicalWho, visit: ReadableVisit): ReadableVisit {
    assertOwn(who, visit);
    if (visit.row.state !== 'draft') throw new ApiError(409, 'visit_signed');
    return visit;
  }

  async #line(tx: Tx, who: ClinicalWho, row: VisitRow, id: string) {
    return (await servicesOf(tx, who, row)).find((s) => s.invoiceLineId === id);
  }

  /** The visit's next version, its audit row (ids and the quantity) and its signal. */
  async #changed(
    tx: Tx,
    { scope }: ClinicalWho,
    { id, patientId }: VisitRow,
    requestId: string,
    event: AuditEventName,
    data: Record<string, string | number>,
  ): Promise<void> {
    const { tenantId, userId } = scope;
    const actor: ClinicalActor = { tenantId, userId, requestId, at: this.clock.now() };
    const row = await touchVisit(tx, actor, id);
    await auditVisit(tx, actor, event, id, { patientId, ...data });
    await visitSignal(tx, tenantId, id, row.version);
  }
}
