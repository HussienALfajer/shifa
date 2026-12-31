// Which plan each address of the drawings opens with.
import { numbered, PLANS, type Plan } from './model.ts';

export type PlanCase =
  | 'none'
  | 'none-read'
  | 'several'
  | 'draft'
  | 'offered'
  | 'accepted'
  | 'part'
  | 'begun'
  | 'expired'
  | 'impossible'
  | 'stopped'
  | 'read'
  | 'no-prices'
  | 'conflict'
  | 'no-account'
  | 'newer'
  | 'left'
  | 'loading'
  | 'error'
  | 'denied'
  | 'declined'
  | 'completed'
  | 'outside'
  | 'limit'
  | 'minor';
const SAME: Partial<Record<PlanCase, string>> = {
  read: 'part',
  'no-prices': 'accepted',
  outside: 'draft',
  limit: 'draft',
  minor: 'offered',
  'no-account': 'offered',
  newer: 'offered',
  several: 'part',
  left: 'part',
};
export function begin(id: PlanCase): Plan | undefined {
  const found = PLANS[SAME[id] ?? id];
  if (!found) return undefined;
  return id === 'newer' ? { ...found, sent: 'newer', number: numbered('2026-000331') } : found;
}
export const HELP: Partial<Record<Plan['state'], string>> = {
  draft: 'لا يراها المريض ولا الاستقبال قبل أن تقدّم العرض.',
};
