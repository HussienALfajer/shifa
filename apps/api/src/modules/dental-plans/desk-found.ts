// What was found of a chart's plans, work and charges, as `decideWork` of @shifa/dental-plans reads it.
import type { Desk, DeskRow } from '@shifa/dental-plans';
import type { Found } from './work-found.ts';

/** Of a stopped plan, what an agreement charges still: it was done, and may be done again. */
export function deskItems({ plans, listed, ledger }: Found): Desk['items'] {
  const isAgreed = (id: string) =>
    ledger.charges.some((c) => c.by === 'agreement' && c.planItemId === id);
  return plans
    .flatMap((p) => p.items.filter((i) => p.row.stoppedAt === null || isAgreed(i.id)))
    .filter((i) => i.cancelledAt === null && i.droppedAt === null)
    .map(({ id, terms, answer, doneOn }) => ({
      ...{ id, records: terms.recordIds, accepted: answer === 'yes', per: terms.per },
      ...{ count: terms.count, done: doneOn !== null },
      treatment: listed.get(terms.serviceId)?.dental ?? null,
    }));
}

export function deskRows({ works, listed, ledger }: Found): DeskRow[] {
  const { charges, invoices, itemOf } = ledger;
  const issued = (id: string) => (invoices.get(id)?.state ?? 'draft') !== 'draft';
  return works.flatMap(({ row, records }): DeskRow[] => {
    const { id, planItemId: itemId, serviceId, units } = row;
    const undone = row.undoneAt !== null;
    const stands = charges.some((c) => c.doneId === id && issued(c.invoiceId));
    if (undone && !stands) return [];
    const item = itemId === null ? undefined : itemOf(itemId);
    const per =
      item?.terms.per ?? (serviceId === null ? null : (listed.get(serviceId)?.dental.per ?? null));
    const ids = (planned: boolean) => records.filter((r) => r.planned === planned).map((r) => r.id);
    return [
      {
        ...{ id, itemId, serviceId, per, units, undone, stands },
        ...{ records: ids(false), planned: ids(true) },
      },
    ];
  });
}
