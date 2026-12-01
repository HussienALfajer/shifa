// The day rules of the queue (spec A-05 criteria 3, 4): implemented beside the move table in the
// appointments module, which the appointment's detail shares.
export { type DayRuleInput, dayRefusal, noShowDueAt } from '../appointments/index.ts';
