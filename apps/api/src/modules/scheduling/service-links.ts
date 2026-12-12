// The appointment type's default service (SCH-05; spec A-06 criterion 10; slice A-06-04a, gap
// 52): set from the price list, which the billing module owns, while the column lives on this
// module's `appointment_type`. One service per type, several types per service: linking a type
// moves it from the service it had. Every function runs in the caller's transaction and never
// changes a type's `updated_at` (A-04's form shows the link read only).
import { appointmentType, type Tx } from '@shifa/db';
import { and, eq, inArray, isNull, notInArray } from 'drizzle-orm';

/** A type linked to this service that was linked to another one. */
export interface TypeMoved {
  typeId: string;
  fromServiceId: string;
}

/** The active types among `typeIds` with the service each starts with (null: none). */
export async function activeTypeLinks(
  tx: Tx,
  typeIds: readonly string[],
): Promise<Map<string, string | null>> {
  if (typeIds.length === 0) return new Map();
  const rows = await tx
    .select({ id: appointmentType.id, serviceId: appointmentType.defaultServiceId })
    .from(appointmentType)
    .where(and(inArray(appointmentType.id, [...typeIds]), isNull(appointmentType.archivedAt)));
  return new Map(rows.map((r) => [r.id, r.serviceId]));
}

/** The active types that start with each of `serviceIds`, by service. */
export async function typesOfServices(
  tx: Tx,
  serviceIds: readonly string[],
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (serviceIds.length === 0) return out;
  const rows = await tx
    .select({ id: appointmentType.id, serviceId: appointmentType.defaultServiceId })
    .from(appointmentType)
    .where(
      and(
        inArray(appointmentType.defaultServiceId, [...serviceIds]),
        isNull(appointmentType.archivedAt),
      ),
    )
    .orderBy(appointmentType.id);
  for (const r of rows) {
    if (r.serviceId === null) continue;
    out.set(r.serviceId, [...(out.get(r.serviceId) ?? []), r.id]);
  }
  return out;
}

/**
 * Makes `typeIds` (active types, checked by the caller) the types that start with `serviceId`:
 * the service's other types lose it, and a type linked to another service moves here (returned).
 */
export async function linkServiceTypes(
  tx: Tx,
  serviceId: string,
  typeIds: readonly string[],
): Promise<TypeMoved[]> {
  const before = await activeTypeLinks(tx, typeIds);
  const moved = [...before.entries()]
    .filter((e): e is [string, string] => e[1] !== null && e[1] !== serviceId)
    .map(([typeId, fromServiceId]) => ({ typeId, fromServiceId }));
  const unlinked = eq(appointmentType.defaultServiceId, serviceId);
  await tx
    .update(appointmentType)
    .set({ defaultServiceId: null })
    .where(
      typeIds.length === 0 ? unlinked : and(unlinked, notInArray(appointmentType.id, [...typeIds])),
    );
  if (typeIds.length > 0) {
    await tx
      .update(appointmentType)
      .set({ defaultServiceId: serviceId })
      .where(inArray(appointmentType.id, [...typeIds]));
  }
  return moved.sort((a, b) => a.typeId.localeCompare(b.typeId));
}
