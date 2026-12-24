// The custom fields a report prints (spec A-03 criterion 16, spec A-08 criterion 33; slice A-08-05):
// those the owner marked for print, never a sensitive one, never one the roles of the doctor who
// writes may not view, and never an empty one. As words, so the paper keeps what they said then.
import type { FrozenField, PatientChartField } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { loadFields } from './field-store.ts';
import { chartFieldsOf } from './field-values.ts';

/** `2027-03-05` as «05/03/2027». */
const dayInWords = (day: string): string => day.split('-').reverse().join('/');

/** A value as it is printed; null for none. */
function inWords({ type, value, options }: PatientChartField): string | null {
  if (value === null || value === '') return null;
  if (typeof value === 'boolean') return value ? 'نعم' : 'لا';
  if (type === 'single_choice' || type === 'multi_choice') {
    const ids = Array.isArray(value) ? value : [value];
    const labels = options.filter((o) => ids.includes(o.id)).map((o) => o.label);
    return labels.length === 0 ? null : labels.join('، ');
  }
  return type === 'date' ? dayInWords(String(value)) : String(value);
}

export async function printedFields(
  tx: Tx,
  roles: readonly string[],
  chartId: string,
  now: Date,
): Promise<FrozenField[]> {
  const marked = (await loadFields(tx, now)).filter(({ row }) => row.print && !row.sensitive);
  const fields = await chartFieldsOf(tx, chartId, marked, roles);
  return fields.flatMap((field) => {
    const value = inWords(field);
    return value === null ? [] : [{ label: field.label, value }];
  });
}
