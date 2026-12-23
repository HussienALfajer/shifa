// A percentage typed in the billing setup («إعدادات الفوترة», «عمولة الأطباء»; slice A-07-10,
// OD-214): decimal text from the field to the body, checked as the contract does.
import { checkDecimal, type DecimalRules } from '@shifa/ui';

/** 0 to 100, two decimal places; tighter bounds are the server's. */
export const PCT_RULES = { scale: 2, min: '0', max: '100' } as const;

/** Whether what was typed is a number outside the bounds (not one with a place too many). */
export const outOfRange = (typed: string, rules: DecimalRules): boolean =>
  ['negative', 'below_min', 'above_max'].includes(checkDecimal(typed, rules));
