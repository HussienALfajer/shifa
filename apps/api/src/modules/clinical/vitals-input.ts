// The values of a set as sent, checked (spec A-07 criteria 8, 9; slice A-07-03): 400 with each
// value that is no decimal of its vital's places, 400 `vital_implausible` with the limits of each
// value outside them, and a systolic pressure that is not above the diastolic. No value is ever
// put in an error.
import {
  canonicalVital,
  tenths,
  VITAL_RULES,
  VITALS,
  type Vital,
  vitalProblem,
} from '@shifa/clinical-templates';
import type { ValidationIssueReason, VitalValues, VitalValuesInput } from '@shifa/contracts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';

export const invalidVitals = (path: string, reason: ValidationIssueReason) =>
  new RequestValidationError([{ path, code: 'custom', reason }]);

export function checkedValues(input: VitalValuesInput): VitalValues {
  const problems = (kind: ReturnType<typeof vitalProblem>): Vital[] =>
    VITALS.filter((vital) => {
      const text = input[vital];
      return text !== undefined && vitalProblem(vital, text) === kind;
    });
  const unread = problems('scale');
  if (unread.length > 0) {
    throw new RequestValidationError(
      unread.map((vital) => ({
        path: `body.values.${vital}`,
        code: 'custom' as const,
        reason: 'scale' as const,
      })),
    );
  }
  const outside = problems('implausible');
  if (outside.length > 0) {
    const error = new ApiError(400, 'vital_implausible');
    error.figures = {
      fields: outside.map((name) => ({
        name,
        min: VITAL_RULES[name].min,
        max: VITAL_RULES[name].max,
      })),
    };
    throw error;
  }
  const values = {} as VitalValues;
  for (const vital of VITALS) {
    const text = input[vital];
    values[vital] = text === undefined ? null : canonicalVital(vital, text);
  }
  const { systolic, diastolic } = values;
  if (systolic && diastolic && (tenths(systolic) ?? 0n) <= (tenths(diastolic) ?? 0n)) {
    throw invalidVitals('body.values.systolic', 'systolic_not_above');
  }
  return values;
}
