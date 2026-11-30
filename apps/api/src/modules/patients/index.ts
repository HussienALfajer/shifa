// Public surface of the patients module: other code imports from here, never from its files.
export {
  type BookedChart,
  bookedCharts,
  chartToBook,
  isActiveDoctor,
  joinTreatingDoctor,
} from './booking.ts';
export { assertMergeStepsRegistered, MERGE_STEP_KEYS } from './merge-steps.ts';
export { PatientsModule } from './patients.module.ts';
