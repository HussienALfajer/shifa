// Whose consents they are and how they are said, as every question of them takes it (slice B-02-10).
import type { PlanPatient, PlanWords } from '../plans/place.ts';
import type { ConsentsText } from './text.ts';

export interface ConsentsOf {
  readonly tenantId: string;
  readonly patient: PlanPatient;
  /** The clinic's. */
  readonly zone: string;
  /** Under eighteen: a parent or guardian signs. */
  readonly isMinor: boolean;
  /** The visit it is done in; null: on the chart. */
  readonly visitId: string | null;
}
export interface ConsentWords {
  readonly text: ConsentsText;
  readonly plans: PlanWords;
}
