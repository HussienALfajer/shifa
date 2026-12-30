// Which columns of the archive name a row of another table without a foreign key to say so (spec A-12
// criterion 36): the user who did something, and a few more.

export const SOFT: Readonly<Record<string, string>> = {
  'chart_link.linked_by_user': 'membership.user_id',
  'chart_link.merged_from': 'patient.id',
  'plan_bundle_application.bundle_id': 'plan_bundle.id',
  'plan_bundle_application.prescription_id': 'prescription.id',
  'visit_service.invoice_id': 'invoice.id',
  'visit_service.invoice_line_id': 'invoice_line.id',
  'visit_service.service_id': 'service.id',
  'cash_movement.receipt_id': 'receipt.id',
  'queue_entry.manual_after': 'queue_entry.appointment_id',
  'queue_entry.placed_after': 'queue_entry.appointment_id',
  'dental_consent_item.plan_item_id': 'dental_plan_item.id',
  'dental_consent_item.record_ids': 'tooth_event.record_id',
  'dental_done_record.record_id': 'tooth_event.record_id',
  'dental_offer_item.record_ids': 'tooth_event.record_id',
  'tooth_event.ended_by_record_id': 'tooth_event.record_id',
  'visit_condition.diagnosis_id': 'visit_diagnosis.id',
  'visit_diagnosis_revision.diagnosis_id': 'visit_diagnosis.id',
};
/** User ids whose names do not say so. */
const USERS = new Set(['by', 'actor_id']);
/** Codes that end as a user's id does. */
const NO_USER = new Set([
  'dental_charge.by',
  'queue_entry.no_show_by',
  'queue_entry.arrived_by',
  'chart_link.linked_by',
]);

/** `table.column` it names a row of, where the schema has no key to say so. */
export function softLink(table: string, column: string): string | null {
  const at = `${table}.${column}`;
  if (SOFT[at] !== undefined) return SOFT[at];
  if (NO_USER.has(at)) return null;
  return column.endsWith('_by') || USERS.has(column) ? 'membership.user_id' : null;
}
