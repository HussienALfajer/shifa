// A custom field's value in words, as the chart's card and the merge show it (spec A-03 criterion 16).
import type { ChartField } from '../data.ts';
import { nationalPhone, shortDate } from '../format.ts';
import type { PatientText } from '../text.ts';

/** '' for an empty one. */
export function fieldValueText(text: PatientText, field: ChartField): string {
  const v = field.value;
  if (v === null || v === '' || (Array.isArray(v) && v.length === 0)) return '';
  const label = (id: string) => {
    const o = field.options.find((x) => x.id === id);
    if (!o) return '';
    return o.archived ? text('archivedChoice', { label: o.label }) : o.label;
  };
  switch (field.type) {
    case 'single_choice':
      return typeof v === 'string' ? label(v) : '';
    case 'multi_choice':
      return Array.isArray(v)
        ? v
            .map(label)
            .filter((l) => l !== '')
            .join('، ')
        : '';
    case 'yes_no':
      return v === true ? text('yes') : text('no');
    case 'date':
      return typeof v === 'string' ? shortDate(v) : '';
    case 'phone':
      return typeof v === 'string' ? nationalPhone(v) : '';
    case 'text':
    case 'long_text':
    case 'number':
      return String(v);
  }
}
